/**
 * Retention for usage stats (docs/integrations/usage-stats.md, "Retention"):
 * a batch of sessions is kept for 12 months from when it arrived, then
 * deleted by the Worker's daily Cron Trigger (`scheduled` in src/server.ts).
 */

/** How long a usage batch is kept, in months from its arrival. */
export const USAGE_RETENTION_MONTHS = 12

/** The oldest `received_at` that is kept at `now`: the same instant 12 months earlier, in UTC. */
export function usageRetentionCutoff(now: Date): string {
  const cutoff = new Date(now.getTime())
  cutoff.setUTCMonth(cutoff.getUTCMonth() - USAGE_RETENTION_MONTHS)
  return cutoff.toISOString()
}

/**
 * Deletes every usage batch that arrived before the cutoff and returns how
 * many it deleted. The table has no index on `received_at` (each would be a
 * row written per batch), so this scans it once a day, which costs only reads.
 */
export async function pruneUsageSessions(db: D1Database, now: Date): Promise<number> {
  const result = await db
    .prepare('DELETE FROM usage_batches WHERE received_at < ?1')
    .bind(usageRetentionCutoff(now))
    .run()
  return result.meta.changes ?? 0
}
