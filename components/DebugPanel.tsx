'use client'

/**
 * ============================================================================
 * LESSON 4: WATCHING IDENTITY (the debug panel)
 * ============================================================================
 * This panel makes PostHog's invisible state visible. Keep your eye on it
 * during the identify() moment after question 5: you'll watch distinct_id
 * flip from a random UUID to your chosen ID in real time. That flip, and
 * what it does NOT change (the past events), is the whole identity model.
 */

import { usePostHog } from 'posthog-js/react'
import { useEffect, useState } from 'react'

export function DebugPanel({ identified }: { identified: boolean }) {
  const posthog = usePostHog()
  const [state, setState] = useState({
    distinctId: '(loading)',
    sessionId: '(loading)',
    replayStatus: '(loading)',
    hintFlag: '(loading)',
    hintVariant: '(loading)',
  })

  useEffect(() => {
    // Poll once a second. Fine for a debug tool; never ship a poller like
    // this to real users.
    const t = setInterval(() => {
      setState({
        /**
         * get_distinct_id(): who PostHog currently thinks this browser is.
         * Anonymous = a UUID persisted in localStorage/cookie, which is
         * why a hard refresh keeps the same anonymous ID but incognito
         * gets a fresh one. Try both and watch this value.
         */
        distinctId: posthog.get_distinct_id?.() ?? '(not loaded)',

        /**
         * get_session_id(): the session replay / session analytics id.
         * Rotates after 30min idle. This is the id you paste into
         * PostHog's replay search to find the recording you're currently
         * generating.
         */
        sessionId: posthog.get_session_id?.() ?? '(not loaded)',

        /**
         * sessionRecording.status: the first thing to check in every
         * "replay isn't working" thread. 'active' or 'sampled' = healthy.
         * 'disabled' = project settings said no. 'buffering' = waiting
         * on config/sampling decision.
         */
        replayStatus:
          (posthog as any).sessionRecording?.status ?? '(not started)',

        /**
         * Flags on the client. NOTE: flags load asynchronously after
         * init. Code that checks a flag synchronously on first paint sees
         * undefined: THE classic flag bug (flicker, wrong variant on
         * first render). The React hooks used in QuizScreen re-render
         * when flags arrive, which is the correct pattern.
         */
        hintFlag: String(posthog.isFeatureEnabled?.('hint-button-enabled')),
        hintVariant: String(posthog.getFeatureFlag?.('hint-style-test')),
      })
    }, 1000)
    return () => clearInterval(t)
  }, [posthog])

  return (
    <div className="debug-panel">
      <span>
        <b>distinct_id</b> {state.distinctId}
      </span>
      <span>
        <b>identified</b>{' '}
        <span className={identified ? 'ok' : 'warn'}>
          {identified ? 'yes' : 'no (anonymous)'}
        </span>
      </span>
      <span>
        <b>session_id</b> {state.sessionId}
      </span>
      <span>
        <b>replay</b>{' '}
        <span className={state.replayStatus === 'active' ? 'ok' : 'warn'}>
          {state.replayStatus}
        </span>
      </span>
      <span>
        <b>hint-button-enabled</b> {state.hintFlag}
      </span>
      <span>
        <b>hint-style-test</b> {state.hintVariant}
      </span>
    </div>
  )
}
