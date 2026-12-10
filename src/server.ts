import handler from '@tanstack/react-start/server-entry'
import { pruneUsageSessions } from '#/lib/usage-retention'

/**
 * The Worker's entry (`main` in wrangler.jsonc). TanStack Start builds this
 * file in place of its default entry when it exists.
 *
 * It exists for one reason: the default entry exports only `fetch`, and the
 * usage-stats retention needs a `scheduled` handler for its Cron Trigger
 * (`triggers.crons` in wrangler.jsonc). Requests go to TanStack Start's own
 * handler unchanged.
 */
export default {
  // Only the request: TanStack's handler takes its own options, not the Worker's env and ctx.
  fetch: (request) => handler.fetch(request),

  /** The daily Cron Trigger: deletes usage sessions older than the retention period. */
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(
      pruneUsageSessions(env.DB, new Date(controller.scheduledTime)).then(
        (deleted) => console.log(`[usage-retention] deleted ${deleted} old usage sessions`),
        (error: unknown) => {
          console.error('[usage-retention] pruning failed', error)
          throw error
        },
      ),
    )
  },
} satisfies ExportedHandler<Env>
