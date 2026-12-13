import { isKnownVersion, VERSION_PATTERN } from '#/lib/releases'

/**
 * The game's session summary, schema 1 (docs/integrations/usage-stats.md,
 * "A session summary"), parsed strictly. The client is untrusted, so:
 *
 * - members the contract does not name are dropped, at every level;
 * - every number is clamped into its range, and must be a number;
 * - every map key is a game id (`MAP_KEY_PATTERN`), at most `MAX_MAP_KEYS` per map;
 * - an implausible session (over 24 hours, or more time in its modes or frame
 *   buckets than it lasted) is refused;
 * - the only free text is the build, the OS and the GPU, cut to length.
 *
 * A summary that breaks a rule throws `SummaryError`; the endpoint answers it
 * as that one session's `invalid` outcome, not as a failed request.
 */

export const USAGE_SCHEMA = 1

/** A game id: the keys of every map, and the platform. */
export const MAP_KEY_PATTERN = /^[a-z][a-z0-9_]{0,31}$/
export const MAX_MAP_KEYS = 64

/** A session longer than this is not a real one. */
export const MAX_DURATION_S = 24 * 60 * 60

/** The frame-rate buckets, in the order of a `frames` array: frames per second. */
export const FRAME_BUCKETS = ['120+', '90', '60', '50', '40', '30', '20', '10', '<10'] as const

/** `ram_gb` is one of these; any other number falls to the band at or below it. */
export const RAM_BANDS = [4, 8, 16, 32, 64] as const

/** The cap on any counter (a count, kilograms, damage). */
export const COUNTER_MAX = 1_000_000_000

/** A session may start at most this far ahead of the server's clock (clock skew). */
export const STARTED_MAX_AHEAD_MS = 60 * 60 * 1000
/** ...and at most this long ago. The game drops a queued summary after 7 days. */
export const STARTED_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SCREEN_PATTERN = /^[1-9]\d{2,4}x[1-9]\d{2,4}$/
const STARTED_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?Z$/
const CONTROL_CHARS = /[\u0000-\u001F\u007F]/g

const LOAD_COUNT_MAX = 100_000
const LOAD_MS_MAX = MAX_DURATION_S * 1000

export type CountMap = Record<string, number>
export type LoadStats = { count: number; total_ms: number; max_ms: number }

export const OUTCOME_MAPS = ['lost_by', 'lost_to', 'kills', 'hits', 'damage'] as const
export type Outcomes = Record<(typeof OUTCOME_MAPS)[number], CountMap>

/** The maps, stored as members of the session (`storedSession` in endpoints/usage.ts). */
export type UsagePayload = {
  modes: CountMap
  frames: Record<string, number[]>
  loads: Record<string, LoadStats>
  use: CountMap
  blocks: CountMap
  outcomes: Outcomes
}

export type UsageSession = {
  installId: string
  sessionId: string
  schema: number
  version: string
  unknownVersion: boolean
  build: string | null
  platform: string
  os: string | null
  gpu: string | null
  cpuCores: number | null
  ramGb: number | null
  screen: string | null
  uiScale: number | null
  /** The start hour, `YYYY-MM-DDTHH:00:00.000Z`. */
  started: string
  durationS: number
  payload: UsagePayload
}

/** A summary that breaks the contract. Its message names the member. */
export class SummaryError extends Error {}

/** A lowercased UUID, or null when the value is not one. */
export function uuid(value: unknown): string | null {
  return typeof value === 'string' && UUID_PATTERN.test(value) ? value.toLowerCase() : null
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function requireUuid(value: unknown, field: string): string {
  const result = uuid(value)
  if (!result) throw new SummaryError(`${field} must be a UUID`)
  return result
}

/** Free text: control characters removed, trimmed, cut to `max`; null for anything else. */
function text(value: unknown, max: number): string | null {
  if (typeof value !== 'string') return null
  const clean = value.replace(CONTROL_CHARS, ' ').replace(/\s+/g, ' ').trim()
  return clean ? clean.slice(0, max) : null
}

/** A number clamped into `[min, max]` and rounded to `decimals`; throws for anything not a finite number. */
function number(value: unknown, field: string, min: number, max: number, decimals = 0): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new SummaryError(`${field} must be a number`)
  }
  const scale = 10 ** decimals
  return Math.round(Math.min(max, Math.max(min, value)) * scale) / scale
}

/** Like `number`, but an absent or mistyped optional member is null. */
function optionalNumber(value: unknown, min: number, max: number, decimals = 0): number | null {
  return typeof value === 'number' && Number.isFinite(value)
    ? number(value, '', min, max, decimals)
    : null
}

/**
 * The entries of a map member: an object whose keys are all game ids, at most
 * `MAX_MAP_KEYS` of them. An absent member is an empty map.
 */
function mapEntries(value: unknown, field: string): Array<[string, unknown]> {
  if (value === undefined || value === null) return []
  if (!isObject(value)) throw new SummaryError(`${field} must be an object`)

  const entries = Object.entries(value)
  if (entries.length > MAX_MAP_KEYS) {
    throw new SummaryError(`${field} has more than ${MAX_MAP_KEYS} keys`)
  }
  for (const [key] of entries) {
    if (!MAP_KEY_PATTERN.test(key)) throw new SummaryError(`${field} has a key that is not a game id`)
  }
  return entries
}

function countMap(value: unknown, field: string, max = COUNTER_MAX): CountMap {
  return Object.fromEntries(
    mapEntries(value, field).map(([key, count]) => [key, number(count, `${field}.${key}`, 0, max)]),
  )
}

function frames(value: unknown): Record<string, number[]> {
  return Object.fromEntries(
    mapEntries(value, 'frames').map(([mode, buckets]) => {
      if (!Array.isArray(buckets) || buckets.length !== FRAME_BUCKETS.length) {
        throw new SummaryError(`frames.${mode} must be an array of ${FRAME_BUCKETS.length} numbers`)
      }
      return [mode, buckets.map((seconds) => number(seconds, `frames.${mode}`, 0, MAX_DURATION_S))]
    }),
  )
}

function loads(value: unknown): Record<string, LoadStats> {
  return Object.fromEntries(
    mapEntries(value, 'loads').map(([kind, stats]) => {
      const field = `loads.${kind}`
      if (!isObject(stats)) throw new SummaryError(`${field} must be an object`)
      const total = number(stats.total_ms ?? 0, `${field}.total_ms`, 0, LOAD_MS_MAX)
      return [
        kind,
        {
          count: number(stats.count ?? 0, `${field}.count`, 0, LOAD_COUNT_MAX),
          total_ms: total,
          // The longest load cannot be longer than all of them together.
          max_ms: number(stats.max_ms ?? 0, `${field}.max_ms`, 0, total),
        },
      ]
    }),
  )
}

function outcomes(value: unknown): Outcomes {
  if (value !== undefined && value !== null && !isObject(value)) {
    throw new SummaryError('outcomes must be an object')
  }
  const source = isObject(value) ? value : {}
  return Object.fromEntries(
    OUTCOME_MAPS.map((name) => [name, countMap(source[name], `outcomes.${name}`)]),
  ) as Outcomes
}

/**
 * The start hour. Any UTC time is accepted and cut down to its hour, so
 * nothing finer than the hour is ever stored, whatever the client sends.
 */
function startedHour(value: unknown, now: Date): string {
  if (typeof value !== 'string' || !STARTED_PATTERN.test(value)) {
    throw new SummaryError('started must be a UTC time, YYYY-MM-DDTHH:00:00Z')
  }
  const time = Date.parse(value)
  const hour = Number.isNaN(time) ? '' : new Date(time - (time % 3_600_000)).toISOString()
  // Date.parse rolls an impossible date (Feb 30) over; refuse it instead.
  if (!hour || hour.slice(0, 13) !== value.slice(0, 13)) {
    throw new SummaryError('started is not a real time')
  }
  if (time > now.getTime() + STARTED_MAX_AHEAD_MS) throw new SummaryError('started is in the future')
  if (time < now.getTime() - STARTED_MAX_AGE_MS) throw new SummaryError('started is too long ago')
  return hour
}

/** The largest RAM band at or below `gb` (4 holds anything smaller). */
function ramBand(value: unknown): number | null {
  const gb = optionalNumber(value, 0, Number.MAX_SAFE_INTEGER, 2)
  if (gb === null) return null
  return [...RAM_BANDS].reverse().find((band) => gb >= band) ?? RAM_BANDS[0]
}

const sum = (values: Iterable<number>) => [...values].reduce((total, value) => total + value, 0)

/**
 * Parses one session summary. `now` dates the `started` checks; known
 * versions come from content/releases.
 */
export function parseSessionSummary(value: unknown, now: Date): UsageSession {
  if (!isObject(value)) throw new SummaryError('a session must be an object')
  if (value.schema !== USAGE_SCHEMA) throw new SummaryError(`schema must be ${USAGE_SCHEMA}`)

  const installId = requireUuid(value.install_id, 'install_id')
  const sessionId = requireUuid(value.session_id, 'session_id')

  const version = typeof value.version === 'string' ? value.version.trim() : ''
  if (!VERSION_PATTERN.test(version)) throw new SummaryError('version is missing or not valid')

  const platform = typeof value.platform === 'string' ? value.platform : ''
  if (!MAP_KEY_PATTERN.test(platform)) throw new SummaryError('platform must be a game id')

  if (typeof value.duration_s !== 'number' || !Number.isFinite(value.duration_s) || value.duration_s < 0) {
    throw new SummaryError('duration_s must be a number of seconds')
  }
  if (value.duration_s > MAX_DURATION_S) throw new SummaryError('duration_s is over 24 hours')
  const durationS = Math.round(value.duration_s)

  const payload: UsagePayload = {
    modes: countMap(value.modes, 'modes', MAX_DURATION_S),
    frames: frames(value.frames),
    loads: loads(value.loads),
    use: countMap(value.use, 'use'),
    blocks: countMap(value.blocks, 'blocks'),
    outcomes: outcomes(value.outcomes),
  }

  // Each value was rounded on its own, so allow a second of rounding per value.
  const modeSeconds = Object.values(payload.modes)
  if (sum(modeSeconds) > durationS + modeSeconds.length) {
    throw new SummaryError('modes add up to more than duration_s')
  }
  const bucketSeconds = Object.values(payload.frames).flat()
  if (sum(bucketSeconds) > durationS + bucketSeconds.length) {
    throw new SummaryError('frames add up to more than duration_s')
  }

  const screen = typeof value.screen === 'string' && SCREEN_PATTERN.test(value.screen) ? value.screen : null

  return {
    installId,
    sessionId,
    schema: USAGE_SCHEMA,
    version,
    unknownVersion: !isKnownVersion(version),
    build: text(value.build, 80),
    platform,
    os: text(value.os, 120),
    gpu: text(value.gpu, 200),
    cpuCores: optionalNumber(value.cpu_cores, 1, 1024),
    ramGb: ramBand(value.ram_gb),
    screen,
    uiScale: optionalNumber(value.ui_scale, 0.25, 8, 2),
    started: startedHour(value.started, now),
    durationS,
    payload,
  }
}
