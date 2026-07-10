import type { Metadata } from 'next'
import './globals.css'
import { PHProvider } from './providers'

export const metadata: Metadata = {
  title: 'HogPrep',
  description: 'Learn PostHog by quizzing yourself inside an app instrumented with PostHog.',
}

/**
 * The root layout wraps every page in PHProvider (see app/providers.tsx).
 * That provider is where posthog-js is initialized, so by the time any
 * component renders, `usePostHog()` works anywhere in the tree.
 *
 * LESSON: posthog-js is a BROWSER library. This layout is a Server
 * Component (no 'use client'), so it cannot touch posthog-js itself; it
 * delegates to the client-side provider. Mixing this up causes the classic
 * "window is not defined" / hydration errors you see all over the forum.
 */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <PHProvider>{children}</PHProvider>
      </body>
    </html>
  )
}
