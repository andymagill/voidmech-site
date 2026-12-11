import { describe, expect, it } from 'vitest'
import { sqliteDb } from '#/test/sqlite-d1'
import { EXPIRED_VOTER_HASH, pruneExpired, retentionCutoff } from './retention'

type Store = ReturnType<typeof sqliteDb>

const now = new Date('2026-12-10T04:17:00.000Z')

/** Either side of the cutoff (2025-12-10T04:17:00.000Z): only `old` and `edge` are past it. */
const times = {
  old: '2025-12-10T03:00:00.000Z',
  edge: '2025-12-10T04:16:59.999Z',
  kept: '2025-12-10T04:17:00.000Z',
  new: '2026-12-10T03:00:00.000Z',
} as const

function insertUsage(store: Store, installHash: string, receivedAt: string) {
  store.sqlite
    .prepare('INSERT INTO usage_batches (install_hash, received_at, sessions_json) VALUES (?, ?, ?)')
    .run(installHash, receivedAt, '[]')
}

function insertCrash(store: Store, fingerprint: string, createdAt: string) {
  store.sqlite
    .prepare(
      `INSERT INTO crash_reports (fingerprint, version, platform, exception, install_hash, created_at)
       VALUES (?, '0.5.0', 'windows', 'E', 'h', ?)`,
    )
    .run(fingerprint, createdAt)
}

function insertSubmission(store: Store, kind: string, message: string, createdAt: string) {
  store.sqlite
    .prepare('INSERT INTO submissions (kind, email, message, created_at) VALUES (?, ?, ?, ?)')
    .run(kind, kind === 'newsletter' ? `${message}@example.com` : null, message, createdAt)
}

function insertVote(store: Store, optionId: string, voterHash: string, createdAt: string) {
  store.sqlite
    .prepare(`INSERT INTO votes (poll_id, option_id, voter_hash, created_at) VALUES ('p', ?, ?, ?)`)
    .run(optionId, voterHash, createdAt)
}

describe('retention', () => {
  it('keeps 12 months', () => {
    expect(retentionCutoff(now)).toBe('2025-12-10T04:17:00.000Z')
  })

  it('deletes only usage batches that arrived more than 12 months ago', async () => {
    const store = sqliteDb()
    for (const [name, time] of Object.entries(times)) insertUsage(store, name, time)

    const result = await pruneExpired(store.db, now)

    expect(result.usageBatches).toBe(2)
    expect(store.query('SELECT install_hash FROM usage_batches ORDER BY received_at')).toEqual([
      { install_hash: 'kept' },
      { install_hash: 'new' },
    ])
  })

  it('deletes crash reports older than 12 months', async () => {
    const store = sqliteDb()
    for (const [name, time] of Object.entries(times)) insertCrash(store, name, time)

    const result = await pruneExpired(store.db, now)

    expect(result.crashReports).toBe(2)
    expect(store.query('SELECT fingerprint FROM crash_reports ORDER BY created_at')).toEqual([
      { fingerprint: 'kept' },
      { fingerprint: 'new' },
    ])
  })

  it('deletes old feedback and bug reports, and never a newsletter address', async () => {
    const store = sqliteDb()
    insertSubmission(store, 'feedback', 'old-feedback', times.old)
    insertSubmission(store, 'bug_report', 'old-bug', times.edge)
    insertSubmission(store, 'newsletter', 'old-subscriber', times.old)
    insertSubmission(store, 'feedback', 'new-feedback', times.kept)
    insertSubmission(store, 'bug_report', 'new-bug', times.new)

    const result = await pruneExpired(store.db, now)

    expect(result.submissions).toBe(2)
    expect(store.query('SELECT message FROM submissions ORDER BY created_at, message')).toEqual([
      { message: 'old-subscriber' },
      { message: 'new-feedback' },
      { message: 'new-bug' },
    ])
  })

  it('strips the voter hash from old votes and keeps the votes, so a past poll keeps its results', async () => {
    const store = sqliteDb()
    insertVote(store, 'a', 'hash-old', times.old)
    insertVote(store, 'b', 'hash-edge', times.edge)
    insertVote(store, 'a', 'hash-kept', times.kept)
    insertVote(store, 'b', 'hash-new', times.new)

    expect((await pruneExpired(store.db, now)).votes).toBe(2)
    expect(store.query('SELECT option_id, voter_hash FROM votes ORDER BY created_at')).toEqual([
      { option_id: 'a', voter_hash: EXPIRED_VOTER_HASH },
      { option_id: 'b', voter_hash: EXPIRED_VOTER_HASH },
      { option_id: 'a', voter_hash: 'hash-kept' },
      { option_id: 'b', voter_hash: 'hash-new' },
    ])

    // A second run rewrites nothing: each stripped vote is one row written, once.
    expect((await pruneExpired(store.db, now)).votes).toBe(0)
  })
})
