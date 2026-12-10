import { describe, expect, it } from 'vitest'
import { sqliteDb } from '#/test/sqlite-d1'
import { pruneUsageSessions, usageRetentionCutoff } from './usage-retention'

function insert(store: ReturnType<typeof sqliteDb>, sessionId: string, started: string) {
  store.sqlite
    .prepare(
      `INSERT INTO usage_sessions (install_hash, session_id, schema, version, platform, started, duration_s, created_at)
       VALUES ('hash', ?, 1, '0.5.0', 'windows', ?, 60, ?)`,
    )
    .run(sessionId, started, started)
}

describe('usage retention', () => {
  it('keeps 12 months', () => {
    expect(usageRetentionCutoff(new Date('2026-12-10T04:17:00.000Z'))).toBe('2025-12-10T04:17:00.000Z')
  })

  it('deletes only sessions that started more than 12 months ago', async () => {
    const store = sqliteDb()
    insert(store, 'old', '2025-12-10T03:00:00.000Z')
    insert(store, 'edge', '2025-12-10T04:00:00.000Z')
    insert(store, 'kept', '2025-12-10T05:00:00.000Z')
    insert(store, 'new', '2026-12-10T03:00:00.000Z')

    const deleted = await pruneUsageSessions(store.db, new Date('2026-12-10T04:17:00.000Z'))

    expect(deleted).toBe(2)
    expect(store.query('SELECT session_id FROM usage_sessions ORDER BY started')).toEqual([
      { session_id: 'kept' },
      { session_id: 'new' },
    ])
  })
})
