'use client'

/**
 * ============================================================================
 * LESSON 2: INITIALIZING POSTHOG-JS (and every config option that matters)
 * ============================================================================
 * This is the single most important file for understanding client-side
 * PostHog. Nearly every "PostHog isn't working" forum thread traces back to
 * a decision made (or defaulted) in an init block like this one.
 */

import posthog from 'posthog-js'
import { PostHogProvider } from 'posthog-js/react'
import { useEffect } from 'react'
import { PostHogPageView } from './PostHogPageView'

export function PHProvider({ children }: { children: React.ReactNode }) {
  // Init inside useEffect = init in the BROWSER only, after mount.
  // posthog-js touches window/document, which don't exist during Next's
  // server render. This is the standard SSR-safe pattern; skipping it is
  // where the community's "window is not defined" errors come from.
  useEffect(() => {
    posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY!, {
      /**
       * api_host: '/ingest' — the reverse proxy from next.config.mjs.
       * The browser never talks to posthog.com directly. See the big
       * comment in next.config.mjs for why, and for the ad-blocker
       * limits of this technique.
       */
      api_host: '/ingest',

      /**
       * ui_host — because api_host points at our proxy, PostHog needs to
       * be told separately where the actual PostHog APP lives, so things
       * like the toolbar and "view in PostHog" links work. Forgetting
       * this with a proxy is why people's toolbar won't open.
       */
      ui_host: 'https://us.posthog.com',

      /**
       * defaults — posthog-js config defaults change over time, and the
       * SDK asks you to PIN a defaults-date so upgrades never silently
       * change behavior. '2025-05-24' pins the modern defaults, which
       * include the big one: person_profiles: 'identified_only'.
       *
       * THE IDENTITY LESSON STARTS HERE:
       * 'identified_only' means anonymous visitors do NOT get a person
       * profile (cheaper, more private). Their events still exist, but
       * `person_id` is empty until you call posthog.identify(). This is
       * exactly why "unique users" queries need the
       * coalesce(person_id, distinct_id) pattern you'll see in
       * HOGQL_QUERIES.md, and it's one of the most-asked conceptual
       * questions on the forum.
       */
      defaults: '2025-05-24',

      /**
       * Session replay. Enabled at the PROJECT level in PostHog settings
       * AND controllable here. The recording script (recorder.js) is
       * lazy-loaded from /ingest/static/ only when the server-side config
       * says "record this session".
       *
       * THE DEBUG CHECKLIST (memorize this; it answers a large fraction
       * of replay threads):
       *   1. In the console: window.posthog.sessionRecording.status
       *      -> 'active'/'sampled' = working; 'disabled'/'buffering' = clue.
       *   2. Project settings > Session replay: is recording ON?
       *   3. Sampling rate: 100%? (0% or 10% looks like "randomly broken")
       *   4. Authorized domains for replay: is your domain listed (older
       *      projects have this section)?
       *   5. "Enable recordings using feature flag": is a flag gating
       *      recordings, and is it on for this user?
       *   6. URL / event triggers: do they match your production URLs?
       *   7. Network tab: does /ingest/static/recorder.js load at all?
       *      If it's NEVER fetched, the remote config is saying "don't
       *      record" -> the answer is in settings 2-6, not in your code.
       *   8. Ad blockers and CSP headers block recorder.js and /s/ posts.
       *   9. Non-Next frameworks with hydration issues sometimes need
       *      external_scripts_inject_target: 'head'.
       */
      session_recording: {
        /**
         * maskAllInputs: false so you can SEE quiz interactions in your
         * replays (this is a learning app with no sensitive data). The
         * email field in IdentifyGate.tsx still gets masked individually
         * via the `ph-no-capture` CSS class — go look — because you
         * should always mask PII even when everything else is open.
         * Default is true (mask everything), which is the right default
         * for real products.
         */
        maskAllInputs: false,
      },

      /**
       * capture_pageview: false — deliberate, and a war story. With init
       * running inside useEffect (the SSR-safe pattern above), automatic
       * pageview capture proved unreliable: while building this app we
       * watched $pageleave events arrive in PostHog with ZERO $pageview
       * events. PostHog's Next.js docs prescribe the fix we use: disable
       * automatic capture and send $pageview manually from the router.
       * See app/PostHogPageView.tsx for the other half of this lesson.
       * (Pageleave stays automatic; it hooks page unload, which works
       * regardless.)
       */
      capture_pageview: false,

      /**
       * debug: logs every capture/flag decision to the console. Priceless
       * while learning, noisy in production. Flip to true for your first
       * session and read what it prints — it narrates everything these
       * comments describe.
       */
      debug: false,

      /**
       * loaded — runs once the SDK is ready. We log the distinct_id so
       * you can watch identity work from the very first pageview.
       * Before identify(): a random UUID stored in localStorage.
       * After identify(): your chosen ID. See IdentifyGate.tsx for act two.
       */
      loaded: (ph) => {
        /**
         * GOTCHA WORTH KNOWING: when PostHog is installed via the HTML
         * snippet, it attaches itself to `window.posthog` automatically.
         * When installed via npm (like here), it does NOT: the instance
         * lives in module scope. Every troubleshooting doc says "run
         * window.posthog.sessionRecording.status in the console", and
         * npm users are routinely confused when that's undefined. We
         * attach it manually so console debugging works. Harmless, and
         * common practice in dev.
         */
        ;(window as unknown as { posthog: typeof ph }).posthog = ph
        console.log(
          '[HogPrep] PostHog loaded. Anonymous distinct_id:',
          ph.get_distinct_id()
        )
      },
    })
  }, [])

  /**
   * The React provider makes the posthog instance available via hooks:
   * usePostHog(), useFeatureFlagEnabled(), useFeatureFlagVariantKey().
   * Components use those instead of importing the global singleton, which
   * keeps them testable and SSR-safe.
   */
  return (
    <PostHogProvider client={posthog}>
      {/* Manual pageview capture: see the capture_pageview comment above
          and the full story in app/PostHogPageView.tsx */}
      <PostHogPageView />
      {children}
    </PostHogProvider>
  )
}
