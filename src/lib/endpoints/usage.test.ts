import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeDb, fakeEnv, fakeLimiter, nativeRequest } from '#/test/fakes'
import { sqliteDb } from '#/test/sqlite-d1'
import { CLIENT_KEY_HEADER } from '#/lib/api/guards'
import { hmacHex } from '#/lib/api/request'
import { getSubmissionEndpoint } from './index'
import { DAILY_SESSION_CAP, MAX_FORGETS, MAX_SESSIONS } from './usage'

/** The contract's example summary; the game's test fixture is a copy of this file. */
const EXAMPLE = JSON.parse(readFileSync('docs/integrations/usage-session-v1.json', 'utf8')) as Record<
  string,
  unknown
>
const INSTALL_ID = EXAMPLE.install_id as string
const SESSION_ID = EXAMPLE.session_id as string
const OTHER_INSTALL = 'ffffffff-ffff-4fff-8fff-ffffffffffff'

/** An hour and a half after the example started. */
const NOW = '2026-12-10T15:30:00.000Z'

const headers = { 'content-type': 'application/json', [CLIENT_KEY_HEADER]: 'test-client-key' }

/** The example with `overrides` applied; `n` gives it the n-th distinct session id. */
const summary = (overrides: Record<string, unknown> = {}, n?: number) => ({
  ...EXAMPLE,
  ...(n === undefined ? {} : { session_id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}` }),
  ...overrides,
})

const batch = (sessions: unknown[] = [], forgets: unknown[] = []) => ({ schema: 1, forgets, sessions })

type Store = { db: D1Database }

async function send(
  body: unknown,
  { env = fakeEnv(), store = sqliteDb(), requestHeaders = headers }: {
    env?: Env
    store?: Store
    requestHeaders?: Record<string, string>
  } = {},
) {
  const request = nativeRequest(
    '/api/submissions/usage',
    typeof body === 'string' ? body : JSON.stringify(body),
    requestHeaders,
  )
  const response = await getSubmissionEndpoint('usage')!(request, { ...env, DB: store.db })
  return { response, data: (await response.json()) as Record<string, any> }
}

const statuses = (data: Record<string, any>) =>
  (data.sessions as Array<{ status: string }>).map((outcome) => outcome.status)

const installHash = (installId: string) => hmacHex('test-usage-salt', installId)

type Db = ReturnType<typeof sqliteDb>

/** Every stored session, from every row. */
const storedSessions = (store: Db) =>
  store
    .query<{ sessions_json: string }>('SELECT sessions_json FROM usage_batches')
    .flatMap((row) => JSON.parse(row.sessions_json) as Array<Record<string, any>>)

const rowCount = (store: Db) => store.query('SELECT install_hash FROM usage_batches').length

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(NOW))
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('usage: storing', () => {
  it("stores the contract's example in one row, with the install id only as its HMAC", async () => {
    const store = sqliteDb()
    const { response, data } = await send(batch([summary()]), { store })

    expect(response.status).toBe(200)
    expect(data).toEqual({ forgets: [], sessions: [{ session_id: SESSION_ID, status: 'stored' }] })

    const rows = store.query<{ install_hash: string; received_at: string; sessions_json: string }>(
      'SELECT * FROM usage_batches',
    )
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ install_hash: await installHash(INSTALL_ID), received_at: NOW })
    expect(JSON.parse(rows[0].sessions_json)).toEqual([
      {
        session_id: SESSION_ID,
        schema: 1,
        version: '0.5.0',
        unknown_version: 0,
        build: 'abc1234',
        platform: 'windows',
        os: 'Windows 11 10.0.26100',
        gpu: 'NVIDIA GeForce RTX 3060',
        cpu_cores: 8,
        ram_gb: 16,
        screen: '1920x1080',
        ui_scale: 1,
        started: '2026-12-10T14:00:00.000Z',
        duration_s: 3600,
        modes: EXAMPLE.modes,
        frames: EXAMPLE.frames,
        loads: EXAMPLE.loads,
        use: EXAMPLE.use,
        blocks: EXAMPLE.blocks,
        outcomes: EXAMPLE.outcomes,
      },
    ])
    expect(JSON.stringify(rows)).not.toContain(INSTALL_ID)
  })

  it('answers a resend as duplicate and writes nothing', async () => {
    const store = sqliteDb()
    await send(batch([summary()]), { store })
    vi.setSystemTime(new Date('2026-12-11T09:00:00.000Z'))
    const { data } = await send(batch([summary({ started: '2026-12-11T08:00:00Z' })]), { store })

    expect(statuses(data)).toEqual(['duplicate'])
    expect(rowCount(store)).toBe(1)
  })

  it('answers a session repeated inside one batch as duplicate', async () => {
    const store = sqliteDb()
    const { data } = await send(batch([summary(), summary()]), { store })
    expect(statuses(data)).toEqual(['stored', 'duplicate'])
    expect(storedSessions(store)).toHaveLength(1)
  })

  it('flags a version with no release file as unknown_version, but stores it', async () => {
    const store = sqliteDb()
    const { data } = await send(batch([summary({ version: '0.7.0-3-gabc1234' })]), { store })

    expect(statuses(data)).toEqual(['stored'])
    expect(storedSessions(store)[0].unknown_version).toBe(1)
  })

  it('accepts an empty batch, and one with no lists at all', async () => {
    expect((await send(batch())).data).toEqual({ forgets: [], sessions: [] })
    expect((await send({ schema: 1 })).data).toEqual({ forgets: [], sessions: [] })
  })

  it('stores a full batch of ten sessions as one row written', async () => {
    const store = sqliteDb()
    const sessions = Array.from({ length: MAX_SESSIONS }, (_, n) => summary({}, n))
    const { data } = await send(batch(sessions), { store })

    expect(statuses(data)).toEqual(Array(MAX_SESSIONS).fill('stored'))
    expect(rowCount(store)).toBe(1)
    expect(storedSessions(store)).toHaveLength(MAX_SESSIONS)
  })

  it('writes nothing when no session is stored', async () => {
    const { db, statements } = fakeDb({ respond: () => ({ rows: [] }) })
    await send(batch([summary({ duration_s: 30 * 3600 })]), { store: { db } })
    expect(statements).toHaveLength(0)
  })

  it('takes one install per batch: a session of another install is invalid', async () => {
    const store = sqliteDb()
    const { data } = await send(batch([summary({}, 1), summary({ install_id: OTHER_INSTALL }, 2)]), { store })

    expect(statuses(data)).toEqual(['stored', 'invalid'])
    expect(data.sessions[1].error).toBe('every session in a batch must have the same install_id')
    expect(rowCount(store)).toBe(1)
  })
})

describe('usage: one bad summary', () => {
  it('leaves the others stored, and names what was wrong', async () => {
    const store = sqliteDb()
    const { response, data } = await send(
      batch([summary({}, 1), summary({ duration_s: 30 * 3600 }, 2), summary({}, 3)]),
      { store },
    )

    expect(response.status).toBe(200)
    expect(statuses(data)).toEqual(['stored', 'invalid', 'stored'])
    expect(data.sessions[1]).toEqual({
      session_id: '00000000-0000-4000-8000-000000000002',
      status: 'invalid',
      error: 'duration_s is over 24 hours',
    })
    expect(storedSessions(store)).toHaveLength(2)
  })

  it('refuses a map key outside the pattern', async () => {
    const { data } = await send(batch([summary({ use: { 'Ship Made': 1 } })]))
    expect(data.sessions[0]).toMatchObject({ status: 'invalid', error: 'use has a key that is not a game id' })
  })

  it.each([
    ['30 hours', { duration_s: 30 * 3600 }],
    ['modes adding up past duration_s', { duration_s: 600 }],
    ['frames adding up past duration_s', { duration_s: 3600, modes: {}, frames: { world: [4000, 0, 0, 0, 0, 0, 0, 0, 0] } }],
  ])('refuses an implausible summary: %s', async (_name, overrides) => {
    const store = sqliteDb()
    const { data } = await send(batch([summary(overrides)]), { store })
    expect(statuses(data)).toEqual(['invalid'])
    expect(rowCount(store)).toBe(0)
  })

  it('answers an invalid item that has no usable session id with a null id', async () => {
    const { data } = await send(batch(['nope', { schema: 1, session_id: 'not-a-uuid' }]))
    expect(data.sessions).toEqual([
      { session_id: null, status: 'invalid', error: 'a session must be an object' },
      { session_id: null, status: 'invalid', error: 'install_id must be a UUID' },
    ])
  })

  it('drops unknown members and caps numbers', async () => {
    const store = sqliteDb()
    await send(
      batch([
        summary({
          player_name: 'Ada',
          ip: '203.0.113.7',
          cpu_cores: 100_000,
          ram_gb: 12,
          ui_scale: 99,
          use: { launch: 5e12 },
          outcomes: { ...(EXAMPLE.outcomes as object), chat_log: { hello: 1 } },
          loads: { world: { count: 1, total_ms: 100, max_ms: 999, path: 'C:/Users/ada' } },
        }),
      ]),
      { store },
    )

    const stored = JSON.stringify(store.query('SELECT * FROM usage_batches'))
    for (const leaked of ['Ada', '203.0.113.7', 'chat_log', 'C:/Users', 'player_name']) {
      expect(stored).not.toContain(leaked)
    }
    const [session] = storedSessions(store)
    expect(session).toMatchObject({ cpu_cores: 1024, ram_gb: 8, ui_scale: 8 })
    expect(session.use.launch).toBe(1_000_000_000)
    expect(session.loads.world).toEqual({ count: 1, total_ms: 100, max_ms: 100 })
  })
})

describe('usage: the batch', () => {
  it.each([
    ['schema is not 1', { schema: 2, sessions: [] }],
    ['no schema', { sessions: [] }],
    ['sessions is not an array', { schema: 1, sessions: {} }],
    ['forgets is not an array', { schema: 1, forgets: INSTALL_ID }],
    [`more than ${MAX_SESSIONS} sessions`, batch(Array.from({ length: MAX_SESSIONS + 1 }, (_, n) => summary({}, n)))],
    [`more than ${MAX_FORGETS} forgets`, batch([], Array(MAX_FORGETS + 1).fill(INSTALL_ID))],
  ])('is a 400 when %s, and nothing is written', async (_name, body) => {
    const store = sqliteDb()
    const { response } = await send(body, { store })
    expect(response.status).toBe(400)
    expect(rowCount(store)).toBe(0)
  })

  it('rejects non-JSON, invalid JSON and bodies over 128 KB', async () => {
    const plain = await send(batch(), { requestHeaders: { ...headers, 'content-type': 'text/plain' } })
    expect(plain.response.status).toBe(415)
    expect((await send('{nope')).response.status).toBe(400)
    expect((await send(batch([summary({ build: 'x'.repeat(130 * 1024) })]))).response.status).toBe(413)
  })
})

describe('usage: forgets', () => {
  it("deletes every row of the install's hash, and only those", async () => {
    const store = sqliteDb()
    await send(batch([summary({}, 1)]), { store })
    vi.setSystemTime(new Date('2026-12-10T16:00:00.000Z'))
    await send(batch([summary({}, 2)]), { store })
    await send(batch([summary({ install_id: OTHER_INSTALL }, 3)]), { store })

    const { data } = await send(batch([], [INSTALL_ID]), { store })

    expect(data).toEqual({ forgets: ['done'], sessions: [] })
    expect(store.query('SELECT install_hash FROM usage_batches')).toEqual([
      { install_hash: await installHash(OTHER_INSTALL) },
    ])
  })

  it('applies the forgets before the sessions, whatever order they are listed in', async () => {
    const { db, statements } = fakeDb({ respond: () => ({ rows: [] }) })
    await send({ schema: 1, sessions: [summary({ install_id: OTHER_INSTALL })], forgets: [INSTALL_ID] }, { store: { db } })

    // The read of recent rows comes first; then the one batch, deletes before the insert.
    expect(statements.map((statement) => statement.sql.trim().split(/\s/)[0])).toEqual(['SELECT', 'DELETE', 'INSERT'])
  })

  it('leaves no row for a summary of an install the same batch forgets', async () => {
    const store = sqliteDb()
    await send(batch([summary({}, 1)]), { store })

    const { data } = await send(batch([summary({}, 1), summary({}, 2)], [INSTALL_ID]), { store })

    expect(data.forgets).toEqual(['done'])
    expect(statuses(data)).toEqual(['forgotten', 'forgotten'])
    expect(rowCount(store)).toBe(0)
  })

  it('matches an install id whatever its case', async () => {
    const store = sqliteDb()
    await send(batch([summary()]), { store })
    await send(batch([], [INSTALL_ID.toUpperCase()]), { store })
    expect(rowCount(store)).toBe(0)
  })

  it('answers a forget that is not a UUID as done without a write: nothing can be stored under it', async () => {
    const { db, statements } = fakeDb()
    const { response, data } = await send(batch([], ['nope', 42]), { store: { db } })

    expect(response.status).toBe(200)
    expect(data.forgets).toEqual(['done', 'done'])
    expect(statements).toHaveLength(0)
  })
})

describe('usage: the per-install daily cap', () => {
  /** Stores a row of `count` sessions for `installId` directly, as if it arrived at `receivedAt`. */
  async function seed(store: Db, installId: string, count: number, receivedAt = '2026-12-10T01:00:00.000Z') {
    const sessions = Array.from({ length: count }, (_, n) => ({ session_id: `seed-${receivedAt}-${n}` }))
    store.sqlite
      .prepare('INSERT INTO usage_batches (install_hash, received_at, sessions_json) VALUES (?, ?, ?)')
      .run(await installHash(installId), receivedAt, JSON.stringify(sessions))
  }

  it(`stores ${DAILY_SESSION_CAP} sessions an install a day and marks the rest capped`, async () => {
    const store = sqliteDb()
    await seed(store, INSTALL_ID, DAILY_SESSION_CAP - 2)

    const { data } = await send(batch([1, 2, 3, 4].map((n) => summary({}, n))), { store })

    expect(statuses(data)).toEqual(['stored', 'stored', 'capped', 'capped'])
    expect(storedSessions(store)).toHaveLength(DAILY_SESSION_CAP)
  })

  it('answers a resend of a stored session as duplicate even at the cap', async () => {
    const store = sqliteDb()
    await send(batch([summary()]), { store })
    await seed(store, INSTALL_ID, DAILY_SESSION_CAP)

    expect(statuses((await send(batch([summary()]), { store })).data)).toEqual(['duplicate'])
  })

  it("counts only today's arrivals, and only this install's", async () => {
    const store = sqliteDb()
    await seed(store, INSTALL_ID, DAILY_SESSION_CAP, '2026-12-09T23:59:59.000Z')
    await seed(store, OTHER_INSTALL, DAILY_SESSION_CAP)

    expect(statuses((await send(batch([summary()]), { store })).data)).toEqual(['stored'])
  })
})

describe('usage: abuse limits', () => {
  it('requires the client key and checks it before spending the global budget', async () => {
    const global = fakeLimiter()
    const store = sqliteDb()
    const { response } = await send(batch([summary()]), {
      env: fakeEnv({ USAGE_LIMITER: global.limiter }),
      requestHeaders: { 'content-type': 'application/json', [CLIENT_KEY_HEADER]: 'wrong-key' },
      store,
    })

    expect(response.status).toBe(401)
    expect(global.keys).toEqual([])
    expect(rowCount(store)).toBe(0)
  })

  it('applies the per-IP game limit', async () => {
    const { response } = await send(batch(), { env: fakeEnv({ GAME_LIMITER: fakeLimiter(0).limiter }) })
    expect(response.status).toBe(429)
  })

  it('applies one site-wide limit, per request not per IP, with Retry-After', async () => {
    const global = fakeLimiter(1)
    const env = fakeEnv({ USAGE_LIMITER: global.limiter })
    const store = sqliteDb()

    expect((await send(batch([summary({}, 1)]), { env, store })).response.status).toBe(200)
    const limited = await send(batch([summary({}, 2)]), { env, store })

    expect(limited.response.status).toBe(429)
    expect(limited.response.headers.get('retry-after')).toBe('60')
    expect(global.keys).toEqual(['usage', 'usage'])
    expect(rowCount(store)).toBe(1)
  })

  it('fails closed if the global limiter binding is missing', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { response } = await send(batch([summary()]), {
      env: fakeEnv({ USAGE_LIMITER: undefined as unknown as RateLimit }),
    })
    expect(response.status).toBe(503)
  })

  it('refuses to store anything without USAGE_SALT', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const store = sqliteDb()
    const { response } = await send(batch([summary()], [INSTALL_ID]), {
      env: fakeEnv({ USAGE_SALT: '' }),
      store,
    })
    expect(response.status).toBe(500)
    expect(rowCount(store)).toBe(0)
  })

  it('returns a generic 500 when D1 fails, and logs no body', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { response, data } = await send(batch([summary()]), { store: fakeDb({ fail: true }) })

    expect(response.status).toBe(500)
    expect(JSON.stringify(data)).not.toContain('secret internal detail')
    expect(JSON.stringify(log.mock.calls)).not.toContain(INSTALL_ID)
  })
})
