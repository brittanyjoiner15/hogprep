/**
 * ============================================================================
 * LESSON 3: SERVER-SIDE POSTHOG (posthog-node) AND LOCAL EVALUATION
 * ============================================================================
 * The browser SDK is only half the story. Server-side capture matters for:
 *   - events ad blockers can never see (see next.config.mjs lesson)
 *   - events the client shouldn't be trusted to send (grading, payments)
 *   - backend-only systems (crons, queues, APIs)
 */
import { PostHog } from 'posthog-node'

/**
 * THE BILLING MATH (this constant is the whole lesson):
 *
 * With `personalApiKey` set, posthog-node runs LOCAL EVALUATION: it
 * downloads all flag definitions on an interval and evaluates flags
 * in-process. Flag checks become free and instant. The cost moves to the
 * polling:
 *
 *   - each definitions poll bills as 10 flag requests
 *   - POLL_INTERVAL_MS = 30_000 -> 2 polls/minute
 *   - 10 x 2 x 60 x 24 = 28,800 billable requests / day / instance
 *   - x 30 days = 864,000 / month / instance
 *
 * Now multiply by your instance count. 10 containers = 8.64M/month.
 * And in serverless (Lambda, Vercel functions, edge), every cold start
 * can create a NEW client that immediately polls: this is the #1 cause of
 * the "billable requests are 1,000x my traffic" support threads.
 *
 * Mitigations, in order: fewer/longer polls (bump this constant), a shared
 * cache for definitions across instances, or skip local evaluation and let
 * each getFeatureFlag() call hit the API (better for low-traffic or
 * serverless apps).
 *
 * We use 5 minutes here, not the 30s default: HogPrep is a learning app,
 * and you'll still see the polls arrive in your billing usage view.
 */
const POLL_INTERVAL_MS = 5 * 60 * 1000

/**
 * SINGLETON PATTERN: in dev, Next.js hot-reloads modules constantly. If
 * this file created `new PostHog(...)` at import time without the
 * globalThis guard, every reload would spawn another client, and every
 * client polls flag definitions... which is exactly the accidental
 * multiplier described above, happening on your laptop. The guard makes
 * the lesson concrete: SDK instances are not free.
 */
const globalForPostHog = globalThis as unknown as { posthogClient?: PostHog }

export function getPostHogServer(): PostHog {
  if (!globalForPostHog.posthogClient) {
    globalForPostHog.posthogClient = new PostHog(
      // Same public project key the browser uses: capture is write-only.
      process.env.NEXT_PUBLIC_POSTHOG_KEY!,
      {
        /**
         * The server does NOT go through our /ingest proxy: there's no ad
         * blocker in a server process, so it talks to PostHog directly.
         */
        host: 'https://us.i.posthog.com',

        /**
         * The personal API key (secret!) is what unlocks local evaluation.
         * Without it, getFeatureFlag() falls back to calling the /flags
         * API per check: simpler, still correct, just slower and billed
         * per request. HogPrep works either way, so you can run the app
         * before you've created a personal key.
         */
        personalApiKey: process.env.POSTHOG_PERSONAL_API_KEY || undefined,
        featureFlagsPollingInterval: POLL_INTERVAL_MS,

        /**
         * posthog-node BATCHES events (default: flush every 20 events or
         * 10s) because servers send volume. For a tutorial we want events
         * visible in the Activity tab immediately, so flush after every
         * event. In production you'd remove both lines and let batching
         * do its job. In true serverless you'd instead call
         * `await client.shutdown()` before the function exits so batched
         * events aren't lost when the runtime freezes: "my server-side
         * events randomly go missing on Vercel" is this, every time.
         */
        flushAt: 1,
        flushInterval: 0,
      }
    )
  }
  return globalForPostHog.posthogClient
}
