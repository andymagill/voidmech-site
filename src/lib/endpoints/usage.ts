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
 * One request is a batch: the install ids to forget, then one install's
 * session summaries. Each item gets its own outcome; one bad summary does not
 * fail the others.
 *
 * Writes are kept to the minimum, because D1's free plan allows 100,000 rows
 * written a day for the whole site: a request writes **one row** however many
 * sessions it stores (migrations/0003_usage_batches.sql), plus one per row a
 * forget deletes. Duplicates and the daily cap are worked out from one read of
 * the install's recent rows. The forgets' deletes and the insert go in one
 * `D1.batch`, forgets first, so a resent summary can never bring back rows a
 * forget deleted.
 *
 * Nothing here logs a body or an id, and the IP is never stored: the database
 * holds only `install_hash = HMAC(USAGE_SALT, install_id)`.
 */

/** Numbers and short strings: ten summaries are far below this. */
const MAX_BYTES = 128 * 1024

export const MAX_FORGETS = 4
export const MAX_SESSIONS = 10

/** Sessions stored per install per UTC day (by arrival); the rest are `capped`. */
export const DAILY_SESSION_CAP = 50

/** A session already stored in this window is a `duplicate`. The game drops a queued summary after 7 days. */
export const DUPLICATE_WINDOW_MS = 8 * 24 * 60 * 60 * 1000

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

/** A session as stored in `sessions_json`: the contract's member names, without the install id. */
function storedSession(session: UsageSession) {
  return {
    session_id: session.sessionId,
    schema: session.schema,
    version: session.version,
    unknown_version: session.unknownVersion ? 1 : 0,
    build: session.build,
    platform: session.platform,
    os: session.os,
    gpu: session.gpu,
    cpu_cores: session.cpuCores,
    ram_gb: session.ramGb,
    screen: session.screen,
    ui_scale: session.uiScale,
    started: session.started,
    duration_s: session.durationS,
    ...session.payload,
  }
}

type StoredSession = ReturnType<typeof storedSession>

const RECENT_BATCHES =
  'SELECT received_at, sessions_json FROM usage_batches WHERE install_hash = ?1 AND received_at >= ?2'
const INSERT_BATCH = 'INSERT INTO usage_batches (install_hash, received_at, sessions_json) VALUES (?1, ?2, ?3)'
const FORGET_INSTALL = 'DELETE FROM usage_batches WHERE install_hash = ?1'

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

    const forgotten = new Set(batch.forgets.filter((id): id is string => id !== null))
    // The batch's install is its first session that is not forgotten.
    const installId = batch.sessions
      .map((item) => ('session' in item ? item.session.installId : null))
      .find((id) => id !== null && !forgotten.has(id))

    const outcomes: SessionOutcome[] = []
    const candidates: Array<{ session: UsageSession; outcome: SessionOutcome }> = []
    for (const item of batch.sessions) {
      if ('invalid' in item) {
        outcomes.push({ session_id: item.sessionId, status: 'invalid', error: item.invalid })
        continue
      }
      const { session } = item
      const outcome: SessionOutcome = { session_id: session.sessionId, status: 'forgotten' }
      if (!forgotten.has(session.installId) && session.installId !== installId) {
        outcome.status = 'invalid'
        outcome.error = 'every session in a batch must have the same install_id'
      } else if (!forgotten.has(session.installId)) {
        candidates.push({ session, outcome })
      }
      outcomes.push(outcome)
    }

    const statements: D1PreparedStatement[] = []
    for (const id of forgotten) {
      statements.push(db.prepare(FORGET_INSTALL).bind(await hmacHex(salt, id)))
    }

    if (installId && candidates.length > 0) {
      const installHash = await hmacHex(salt, installId)
      const receivedAt = ctx.now.toISOString()
      const dayStart = `${receivedAt.slice(0, 10)}T00:00:00.000Z`
      const since = new Date(ctx.now.getTime() - DUPLICATE_WINDOW_MS).toISOString()

      const { results } = await db
        .prepare(RECENT_BATCHES)
        .bind(installHash, since)
        .all<{ received_at: string; sessions_json: string }>()

      const seen = new Set<string>()
      let today = 0
      for (const row of results ?? []) {
        const sessions = JSON.parse(row.sessions_json) as StoredSession[]
        for (const session of sessions) seen.add(session.session_id)
        if (row.received_at >= dayStart) today += sessions.length
      }

      const stored: StoredSession[] = []
      for (const { session, outcome } of candidates) {
        if (seen.has(session.sessionId)) {
          outcome.status = 'duplicate'
        } else if (today >= DAILY_SESSION_CAP) {
          outcome.status = 'capped'
        } else {
          outcome.status = 'stored'
          seen.add(session.sessionId)
          today++
          stored.push(storedSession(session))
        }
      }

      if (stored.length > 0) {
        statements.push(db.prepare(INSERT_BATCH).bind(installHash, receivedAt, JSON.stringify(stored)))
      }
    }

    if (statements.length > 0) await db.batch(statements)

    return json({ forgets: batch.forgets.map(() => 'done'), sessions: outcomes }, 200)
  },
})
