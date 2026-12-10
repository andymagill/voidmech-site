/**
 * Retention for usage stats (docs/integrations/usage-stats.md, "Retention"):
 * a session is kept for 12 months from its `started` hour, then deleted by the
 * Worker's daily Cron Trigger (`scheduled` in src/server.ts).
 */

/** How long a usage session is kept, in months from its `started` hour. */
export const USAGE_RETENTION_MONTHS = 12

/** The oldest `started` value that is kept at `now`: the same instant 12 months earlier, in UTC. */
export function usageRetentionCutoff(now: Date): string {
  const cutoff = new Date(now.getTime())
  cutoff.setUTCMonth(cutoff.getUTCMonth() - USAGE_RETENTION_MONTHS)
  return cutoff.toISOString()
}

/**
 * Deletes every usage session that started before the cutoff and returns how
 * many it deleted. `started` is stored as `YYYY-MM-DDTHH:00:00.000Z`, so a
 * string comparison is a time comparison, and the `started` index serves it.
 */
export async function pruneUsageSessions(db: D1Database, now: Date): Promise<number> {
  const result = await db
    .prepare('DELETE FROM usage_sessions WHERE started < ?1')
    .bind(usageRetentionCutoff(now))
    .run()
  return result.meta.changes ?? 0
}
