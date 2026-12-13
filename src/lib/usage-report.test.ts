import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeEnv, nativeRequest } from '#/test/fakes'
import { sqliteDb } from '#/test/sqlite-d1'
import { CLIENT_KEY_HEADER } from '#/lib/api/guards'
import { getSubmissionEndpoint } from '#/lib/endpoints'
// @ts-expect-error: a plain .mjs script with no type declarations
import * as report from '../../scripts/usage-report.mjs'
// @ts-expect-error: a plain .mjs script with no type declarations
import * as seed from '../../scripts/seed-usage-local.mjs'

/**
 * scripts/usage-report.mjs reads what the usage endpoint writes. These tests
 * store through the endpoint itself, on the real schema, so a change to the
 * storage that the report does not follow fails here.
 */
const EXAMPLE = JSON.parse(readFileSync('docs/integrations/usage-session-v1.json', 'utf8'))

type Store = ReturnType<typeof sqliteDb>
type Results = Record<string, Array<Record<string, any>>>
type Filters = { since?: string; version?: string; includeUnknown?: boolean }

/** The example as the n-th session, with `overrides` applied. */
const summary = (n: number, overrides: Record<string, unknown> = {}) => ({
  ...EXAMPLE,
  session_id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
  ...overrides,
})

async function send(store: Store, sessions: unknown[]) {
  const request = nativeRequest('/api/submissions/usage', JSON.stringify({ schema: 1, sessions }), {
    'content-type': 'application/json',
    [CLIENT_KEY_HEADER]: 'test-client-key',
  })
  const response = await getSubmissionEndpoint('usage')!(request, { ...fakeEnv(), DB: store.db })
  const { sessions: outcomes } = (await response.json()) as { sessions: Array<{ status: string }> }
  expect(outcomes.map((outcome) => outcome.status)).toEqual(sessions.map(() => 'stored'))
}

/** Runs every query of the report, by name. */
function run(store: Store, filters: Filters = {}): Results {
  const named = Object.entries(report.queries(report.filterClause(filters)) as Record<string, string>)
  return Object.fromEntries(named.map(([name, sql]) => [name, store.query(sql)]))
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-12-10T15:30:00.000Z'))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('usage report', () => {
  it('counts every session of a batch, from what the endpoint stored', async () => {
    const store = sqliteDb()
    await send(store, [summary(1), summary(2, { started: '2026-12-09T10:00:00Z', gpu: undefined })])
    await send(store, [summary(3, { install_id: 'ffffffff-ffff-4fff-8fff-ffffffffffff' })])
    const results = run(store)

    expect(results.overview).toEqual([
      { installs: 2, sessions: 3, hours: 3, first: '2026-12-09T10:00:00.000Z', last: '2026-12-10T14:00:00.000Z' },
    ])
    expect(results.versions).toEqual([{ version: '0.5.0', unknown: 0, installs: 2, sessions: 3 }])
    expect(results.gpu).toEqual([
      { value: 'NVIDIA GeForce RTX 3060', installs: 2 },
      { value: '(not sent)', installs: 1 },
    ])
    expect(results.ram).toEqual([{ value: '16', installs: 2 }])
    expect(results.modes.find((row) => row.mode === 'dock')).toMatchObject({ installs: 2, minutes_per_session: 15 })
    expect(results.framesByMode.map((row) => row.grp).sort()).toEqual(['dock', 'menu', 'sandbox', 'world'])
    expect(results.loads.find((row) => row.kind === 'world')).toMatchObject({ loads: 6, mean_ms: 4200, longest_ms: 5200 })
    expect(results.funnel).toEqual([{ step0: 2, step1: 2, step2: 2, step3: 2, installs: 2 }])
    expect(results.blocks[0]).toEqual({ key: 'hull', total: 126, installs: 2, sessions: 3 })
    expect(results.outcome_hits[0]).toEqual({ key: 'laser', total: 420, installs: 2, sessions: 3 })
  })

  it('filters single sessions, not whole batches', async () => {
    const store = sqliteDb()
    await send(store, [
      summary(1, { started: '2026-12-01T10:00:00Z' }),
      summary(2),
      summary(3, { version: '0.6.0-12-g25e7a0f' }),
    ])
    const sessions = (filters?: Filters) => run(store, filters).overview[0].sessions

    expect(sessions()).toBe(2)
    expect(sessions({ includeUnknown: true })).toBe(3)
    expect(sessions({ since: '2026-12-05T00:00:00.000Z' })).toBe(1)
    expect(sessions({ version: '0.6.0-12-g25e7a0f', includeUnknown: true })).toBe(1)
    expect(sessions({ version: '0.6.0-12-g25e7a0f' })).toBe(0)
  })

  it("fits in one command line on Windows, the report's only way to send its SQL", () => {
    const where = report.filterClause({ since: '2026-12-05T00:00:00.000Z', version: '0'.repeat(40) })
    // The limit is 32,767 characters, with the paths and any escaping on top of the SQL.
    expect(Object.values(report.queries(where)).join(';\n').length).toBeLessThan(28_000)
  })
})

describe('usage seed', () => {
  it('writes batches with the members the endpoint stores, which --clear removes', async () => {
    const store = sqliteDb()
    await send(store, [summary(1)])
    const [real] = store.query<{ sessions_json: string }>('SELECT sessions_json FROM usage_batches')
    const members = Object.keys(JSON.parse(real.sessions_json)[0]).sort()

    const batches = seed.seedBatches() as Array<{ sessions: object[] }>
    const seeded = batches.flatMap((batch) => batch.sessions)
    store.sqlite.exec(seed.seedSql(batches))

    for (const session of seeded) expect(Object.keys(session).sort()).toEqual(members)
    expect(run(store, { includeUnknown: true }).overview[0]).toMatchObject({ installs: 61, sessions: seeded.length + 1 })

    store.sqlite.exec(seed.CLEAR_SQL)
    expect(run(store, { includeUnknown: true }).overview[0].sessions).toBe(1)
  })
})
