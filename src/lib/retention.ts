/**
 * Retention: what the privacy policy (`/privacy`, `src/content/legal.ts`)
 * promises the site keeps for 12 months, deleted by the Worker's daily Cron
 * Trigger (`scheduled` in src/server.ts):
 *
 * - usage stats (`usage_batches`), from when a batch arrived;
 * - crash reports (`crash_reports`);
 * - feedback and bug reports (`submissions`; newsletter addresses are kept
 *   until the person asks to be removed, so they are not touched here);
 * - votes keep their option and time, so past polls' results stay, but lose
 *   `voter_hash`, the only thing that ties a vote to the voter's network.
 *
 * Change this list and the policy together.
 */

/** How long the site keeps what people and the game send, in months. */
export const RETENTION_MONTHS = 12

/** Written over an expired vote's `voter_hash`: never a real hash, which is 64 hex characters. */
export const EXPIRED_VOTER_HASH = ''

/** The oldest time that is kept at `now`: the same instant 12 months earlier, in UTC. */
export function retentionCutoff(now: Date): string {
  const cutoff = new Date(now.getTime())
  cutoff.setUTCMonth(cutoff.getUTCMonth() - RETENTION_MONTHS)
  return cutoff.toISOString()
}

/** Rows each step changed. */
export type PruneResult = {
  usageBatches: number
  crashReports: number
  submissions: number
  votes: number
}

/**
 * Deletes, or for votes strips, everything older than the cutoff, in one
 * `D1.batch` (one round trip, one transaction). Every table's time is an ISO
 * string, so the comparison is by text. None of these columns is indexed
 * (each index is a row written per insert), so each step scans its table once
 * a day, which costs only reads.
 */
export async function pruneExpired(db: D1Database, now: Date): Promise<PruneResult> {
  const cutoff = retentionCutoff(now)
  const [usageBatches, crashReports, submissions, votes] = await db.batch([
    db.prepare('DELETE FROM usage_batches WHERE received_at < ?1').bind(cutoff),
    db.prepare('DELETE FROM crash_reports WHERE created_at < ?1').bind(cutoff),
    db
      .prepare(`DELETE FROM submissions WHERE kind IN ('feedback', 'bug_report') AND created_at < ?1`)
      .bind(cutoff),
    db
      .prepare('UPDATE votes SET voter_hash = ?2 WHERE created_at < ?1 AND voter_hash <> ?2')
      .bind(cutoff, EXPIRED_VOTER_HASH),
  ])
  const changes = (result: D1Result) => result.meta.changes ?? 0
  return {
    usageBatches: changes(usageBatches),
    crashReports: changes(crashReports),
    submissions: changes(submissions),
    votes: changes(votes),
  }
}
