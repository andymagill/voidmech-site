import { defineEndpoint } from '#/lib/api/endpoint'
import { ApiError, json } from '#/lib/api/http'
import { gameClientGuards, globalRateLimit } from '#/lib/api/guards'
import { hmacHex } from '#/lib/api/request'
import {
  parseSessionSummary,
  SummaryError,
  USAGE_SCHEMA,
  uuid,
  type UsageSession,
} from '#/lib/usage-summary'

/**
 * POST /api/submissions/usage, sent by the game for players who turned on
 * "Send usage stats". The contract, including what the game must do, is
 * docs/integrations/usage-stats.md; the summary's parser is
 * src/lib/usage-summary.ts.
 *
 * One request is a batch: the install ids to forget, then session summaries.
 * Forgets are applied before sessions, all in one `D1.batch` (one round trip,
 * one transaction, in order), so a resent summary can never bring back rows a
 * forget deleted. Each item gets its own outcome; one bad summary does not
 * fail the others.
 *
 * Nothing here logs a body or an id, and the IP is never stored: the database
 * holds only `install_hash = HMAC(USAGE_SALT, install_id)`.
 */

/** Numbers and short strings: ten summaries are far below this. */
const MAX_BYTES = 128 * 1024

export const MAX_FORGETS = 4
export const MAX_SESSIONS = 10

/** Sessions stored per install hash per UTC day (by arrival); the rest are `capped`. */
export const DAILY_SESSION_CAP = 50

export type SessionStatus = 'stored' | 'duplicate' | 'invalid' | 'capped' | 'forgotten'

type SessionItem =
  | { session: UsageSession }
  | { invalid: string; sessionId: string | null }

type UsageBatch = {
  /** Each forget's install id, lowercased; null for one that is not a UUID (nothing can be stored under it). */
  forgets: Array<string | null>
  sessions: SessionItem[]
}

type SessionOutcome = { session_id: string | null; status: SessionStatus; error?: string }

/** The array member `field` of the batch: absent is empty, anything else must be an array of at most `max`. */
function list(value: unknown, field: string, max: number): unknown[] {
  if (value === undefined) return []
  if (!Array.isArray(value)) throw new ApiError(400, `${field} must be an array`)
  if (value.length > max) throw new ApiError(400, `${field} holds more than ${max} items`)
  return value
}

const INSERT_SESSION = `INSERT INTO usage_sessions
  (install_hash, session_id, schema, version, unknown_version, build, platform, os, gpu,
   cpu_cores, ram_gb, screen, ui_scale, started, duration_s, payload_json, created_at)
SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17
WHERE (SELECT COUNT(*) FROM usage_sessions WHERE install_hash = ?1 AND created_at >= ?18) < ?19
ON CONFLICT(install_hash, session_id) DO NOTHING`

/** After an insert that changed nothing, a row here means `duplicate` and none means `capped`. */
const SESSION_EXISTS = 'SELECT 1 AS found FROM usage_sessions WHERE install_hash = ?1 AND session_id = ?2'

const FORGET_INSTALL = 'DELETE FROM usage_sessions WHERE install_hash = ?1'

export const usage = defineEndpoint<UsageBatch>({
  name: 'usage',
  maxBytes: MAX_BYTES,
  // Identify the caller first; the global cap last, so junk can't spend its budget.
  guards: [...gameClientGuards, globalRateLimit('USAGE_LIMITER')],
  parse: (payload, ctx) => {
    if (payload.schema !== USAGE_SCHEMA) throw new ApiError(400, `schema must be ${USAGE_SCHEMA}`)

    const forgets = list(payload.forgets, 'forgets', MAX_FORGETS).map(uuid)
    const sessions = list(payload.sessions, 'sessions', MAX_SESSIONS).map((value): SessionItem => {
      try {
        return { session: parseSessionSummary(value, ctx.now) }
      } catch (error) {
        if (!(error instanceof SummaryError)) throw error
        const sessionId =
          typeof value === 'object' && value !== null ? uuid((value as Record<string, unknown>).session_id) : null
        return { invalid: error.message, sessionId }
      }
    })

    return { forgets, sessions }
  },
  store: async (db, batch, ctx) => {
    const salt = ctx.env.USAGE_SALT
    if (!salt) {
      console.error('USAGE_SALT is not set; refusing usage stats.')
      throw new ApiError(500, 'Usage stats are temporarily unavailable')
    }

    const hashes = new Map<string, Promise<string>>()
    const hashOf = (installId: string) => {
      if (!hashes.has(installId)) hashes.set(installId, hmacHex(salt, installId))
      return hashes.get(installId)!
    }

    const forgotten = new Set(batch.forgets.filter((id): id is string => id !== null))
    const statements: D1PreparedStatement[] = []
    for (const installId of forgotten) {
      statements.push(db.prepare(FORGET_INSTALL).bind(await hashOf(installId)))
    }

    const createdAt = ctx.now.toISOString()
    const dayStart = `${createdAt.slice(0, 10)}T00:00:00.000Z`

    // Each stored candidate's index into `statements`: its insert, then its existence check.
    const outcomes: SessionOutcome[] = []
    const pending: Array<{ outcome: SessionOutcome; at: number }> = []
    for (const item of batch.sessions) {
      if ('invalid' in item) {
        outcomes.push({ session_id: item.sessionId, status: 'invalid', error: item.invalid })
        continue
      }

      const { session } = item
      const outcome: SessionOutcome = { session_id: session.sessionId, status: 'forgotten' }
      outcomes.push(outcome)
      if (forgotten.has(session.installId)) continue

      const installHash = await hashOf(session.installId)
      pending.push({ outcome, at: statements.length })
      statements.push(
        db
          .prepare(INSERT_SESSION)
          .bind(
            installHash,
            session.sessionId,
            session.schema,
            session.version,
            session.unknownVersion ? 1 : 0,
            session.build,
            session.platform,
            session.os,
            session.gpu,
            session.cpuCores,
            session.ramGb,
            session.screen,
            session.uiScale,
            session.started,
            session.durationS,
            JSON.stringify(session.payload),
            createdAt,
            dayStart,
            DAILY_SESSION_CAP,
          ),
        db.prepare(SESSION_EXISTS).bind(installHash, session.sessionId),
      )
    }

    if (statements.length > 0) {
      const results = await db.batch(statements)
      for (const { outcome, at } of pending) {
        const inserted = (results[at].meta.changes ?? 0) > 0
        const exists = (results[at + 1].results?.length ?? 0) > 0
        outcome.status = inserted ? 'stored' : exists ? 'duplicate' : 'capped'
      }
    }

    return json({ forgets: batch.forgets.map(() => 'done'), sessions: outcomes }, 200)
  },
})
