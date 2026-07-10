'use client'

/**
 * ============================================================================
 * LESSON 2b: MANUAL PAGEVIEWS IN A NEXT.JS APP (a war story, live)
 * ============================================================================
 * This component exists because automatic pageview capture genuinely failed
 * in this app. During the build we saw $pageleave events arrive in PostHog
 * with ZERO $pageview events: the SDK's automatic initial pageview doesn't
 * fire reliably when init happens inside a React useEffect after hydration.
 *
 * This is a top-tier community question ("my pageviews are missing /
 * doubled in Next.js"), and PostHog's own Next.js docs prescribe exactly
 * this fix: turn automatic capture off (capture_pageview: false in
 * providers.tsx) and capture $pageview yourself from the router, so YOU
 * control exactly when a "page view" happens in an SPA where the browser
 * never actually reloads.
 *
 * $pageview is not magic: it's a normal event with a well-known name that
 * all of web analytics (and session attribution) keys off. Capturing it
 * manually with $current_url is fully supported.
 */

import { usePathname, useSearchParams } from 'next/navigation'
import { usePostHog } from 'posthog-js/react'
import { Suspense, useEffect } from 'react'

function PageViewTracker() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const posthog = usePostHog()

  useEffect(() => {
    if (pathname && posthog) {
      let url = window.origin + pathname
      const params = searchParams.toString()
      if (params) url += '?' + params
      // $current_url is the property web analytics reads. Without it,
      // your manual pageviews exist but the web analytics dashboard
      // can't place them.
      posthog.capture('$pageview', { $current_url: url })
    }
    // Re-runs on every route change: that's what makes SPA navigation
    // count as pageviews.
  }, [pathname, searchParams, posthog])

  return null
}

/**
 * useSearchParams() requires a Suspense boundary in the App Router
 * (otherwise it forces the whole page into client-side rendering: a real
 * Next.js footgun that shows up as a build warning people ignore).
 */
export function PostHogPageView() {
  return (
    <Suspense fallback={null}>
      <PageViewTracker />
    </Suspense>
  )
}
