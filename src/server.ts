import handler from '@tanstack/react-start/server-entry'
import { pruneExpired } from '#/lib/retention'

/**
 * The Worker's entry (`main` in wrangler.jsonc). TanStack Start builds this
 * file in place of its default entry when it exists.
 *
 * It exists for one reason: the default entry exports only `fetch`, and the
 * retention the privacy policy promises needs a `scheduled` handler for its
 * Cron Trigger (`triggers.crons` in wrangler.jsonc). Requests go to TanStack
 * Start's own handler unchanged.
 */
export default {
  // Only the request: TanStack's handler takes its own options, not the Worker's env and ctx.
  fetch: (request) => handler.fetch(request),

  /** The daily Cron Trigger: deletes what is older than the retention period (src/lib/retention.ts). */
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(
      pruneExpired(env.DB, new Date(controller.scheduledTime)).then(
        (pruned) => console.log('[retention] pruned', JSON.stringify(pruned)),
        (error: unknown) => {
          console.error('[retention] pruning failed', error)
          throw error
        },
      ),
    )
  },
} satisfies ExportedHandler<Env>
