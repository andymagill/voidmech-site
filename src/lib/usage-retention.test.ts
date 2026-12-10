import { describe, expect, it } from 'vitest'
import { sqliteDb } from '#/test/sqlite-d1'
import { pruneUsageSessions, usageRetentionCutoff } from './usage-retention'

function insert(store: ReturnType<typeof sqliteDb>, installHash: string, receivedAt: string) {
  store.sqlite
    .prepare('INSERT INTO usage_batches (install_hash, received_at, sessions_json) VALUES (?, ?, ?)')
    .run(installHash, receivedAt, '[]')
}

describe('usage retention', () => {
  it('keeps 12 months', () => {
    expect(usageRetentionCutoff(new Date('2026-12-10T04:17:00.000Z'))).toBe('2025-12-10T04:17:00.000Z')
  })

  it('deletes only batches that arrived more than 12 months ago', async () => {
    const store = sqliteDb()
    insert(store, 'old', '2025-12-10T03:00:00.000Z')
    insert(store, 'edge', '2025-12-10T04:16:59.999Z')
    insert(store, 'kept', '2025-12-10T04:17:00.000Z')
    insert(store, 'new', '2026-12-10T03:00:00.000Z')

    const deleted = await pruneUsageSessions(store.db, new Date('2026-12-10T04:17:00.000Z'))

    expect(deleted).toBe(2)
    expect(store.query('SELECT install_hash FROM usage_batches ORDER BY received_at')).toEqual([
      { install_hash: 'kept' },
      { install_hash: 'new' },
    ])
  })
})
