/**
 * ============================================================================
 * LESSON 1: THE REVERSE PROXY
 * ============================================================================
 *
 * This file is where HogPrep implements the single most-asked-about topic in
 * the PostHog community: loading PostHog through a reverse proxy instead of
 * hitting `us.i.posthog.com` directly from the browser.
 *
 * WHY PROXY AT ALL?
 * Ad blockers (uBlock Origin, AdGuard, Brave shields...) ship blocklists that
 * include analytics DOMAINS. If your page loads scripts from or sends events
 * to `*.posthog.com`, a meaningful slice of your traffic (often 20-40% of
 * developer-heavy audiences) silently disappears. By routing everything
 * through YOUR domain (`yourapp.com/ingest/...`), domain-based blocking
 * can't see PostHog at all.
 *
 * HOW IT WORKS IN NEXT.JS:
 * `rewrites()` below tells the Next server: "when the browser requests
 * /ingest/<anything>, transparently fetch it from PostHog's servers and
 * return the response." The browser only ever talks to your own origin.
 * In app/providers.tsx we set `api_host: '/ingest'` so posthog-js sends
 * everything here.
 *
 * THE PART EVERYONE GETS WRONG (community question of the month, every month):
 * A reverse proxy defeats DOMAIN-based blocking, but ad blockers ALSO block
 * by URL PATH PATTERN. uBlock's lists match paths like `/e/` and `/i/v0/e/`
 * (PostHog's event-capture endpoints) on ANY domain. So even behind your
 * proxy, some requests can still be blocked. Real thread from July 2026:
 * a user proxied through CloudFront and uBlock still blocked
 * `/<their_path>/e/` while letting `/flags/` through. And in 2026 uBlock
 * STARTED blocking `/flags` too (posthog-js issue #3840).
 *
 * The escalation ladder when you truly cannot lose events:
 *   1. Reverse proxy (this file) - beats domain blocking. Do this always.
 *   2. Proxy through a path that doesn't pattern-match (there is no
 *      posthog-js config for custom endpoint paths - they're hardcoded -
 *      that's GitHub issue #3926, a real feature request).
 *   3. Capture business-critical events SERVER-SIDE with posthog-node
 *      (see app/api/grade/route.ts). The browser can't block what the
 *      browser never sends.
 *
 * EXERCISE (do this once the app runs):
 * Open devtools > Network, filter "ingest". Play the quiz. You should see
 * requests to localhost:3000/ingest/... and NOTHING to posthog.com. Then
 * install uBlock Origin, reload, and watch which /ingest/ requests survive.
 * That difference is the lesson.
 * ============================================================================
 */

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Housekeeping, not a PostHog lesson: a stray package-lock.json higher up
  // the filesystem makes Next guess the wrong workspace root, which breaks
  // the "@/..." import alias. Pinning the root here makes builds portable.
  outputFileTracingRoot: import.meta.dirname,
  async rewrites() {
    return [
      // Static assets first (more specific path wins): recorder.js,
      // surveys.js, the toolbar, etc. live on a separate assets host.
      // If session replay "never loads recorder.js", a broken/missing
      // static rewrite is one of the first things to rule out.
      {
        source: '/ingest/static/:path*',
        destination: 'https://us-assets.i.posthog.com/static/:path*',
      },
      // Everything else: event capture (/e/, /i/v0/e/), feature flags
      // (/flags), remote config (/array/.../config.js), session replay
      // ingestion (/s/), surveys, etc.
      {
        source: '/ingest/:path*',
        destination: 'https://us.i.posthog.com/:path*',
      },
      // NOTE: this is the US Cloud host. EU projects use eu.i.posthog.com
      // and eu-assets.i.posthog.com. Mixing regions is a classic
      // "my events vanish" bug: the SDK gets a 200 from the wrong region
      // and the data lands in nothing.
    ]
  },
  // PostHog's ingestion endpoints are sensitive to trailing slashes;
  // without this, Next can 308-redirect /ingest/e/ -> /ingest/e and
  // some SDK requests get mangled. Straight from PostHog's Next.js docs.
  skipTrailingSlashRedirect: true,
}

export default nextConfig
