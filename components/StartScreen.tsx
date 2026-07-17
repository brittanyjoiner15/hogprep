'use client'

import { usePostHog } from 'posthog-js/react'
import { useState } from 'react'

export function StartScreen({
  onStart,
  onMissions,
  onIdentified,
}: {
  onStart: () => void
  onMissions: () => void
  onIdentified: (name: string) => void
}) {
  const posthog = usePostHog()
  const [returningName, setReturningName] = useState('')

  function handleIdentifySubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!returningName.trim()) return
    /**
     * Same identify() call as IdentifyGate.tsx (see the big lesson comment
     * there). Because we use the SAME slugified name as the distinct_id,
     * a returning user merges back into the same person instead of
     * creating a new one. That id-stability is the whole trick: identify()
     * with a consistent id is idempotent, calling it again is harmless.
     */
    posthog.identify(returningName.trim().toLowerCase().replace(/\s+/g, '-'), {
      name: returningName.trim(),
      source: 'hogprep-quiz',
    })
    onIdentified(returningName.trim())
  }

  return (
    <div className="card">
      <h1>HogPrep 🦔</h1>
      <p>
        Ten questions about the PostHog concepts developers actually ask about
        in the community: identity, proxies, flags, replay, experiments, HogQL,
        and LLM analytics.
      </p>
      <p>
        The twist: <b>this app is instrumented with all of those things.</b>{' '}
        The debug panel at the bottom shows PostHog's live state while you
        play. Answering questions generates the data you'll query afterwards.
      </p>
      <p>
        You're currently <b>anonymous</b>. That matters. It's question 1.
      </p>
      <button className="primary" onClick={onStart}>
        Start the quiz
      </button>{' '}
      <button onClick={onMissions}>Missions 🎯</button>
      <p className="progress">
        Missions are guided exercises (dashboards, cohorts, surveys, webhooks…)
        best done AFTER a round or two of the quiz has generated data.
      </p>
      <hr />
      <p>
        <b>Been here before?</b> Identify yourself and skip straight to the
        missions.
      </p>
      <form onSubmit={handleIdentifySubmit}>
        <label>
          Name (same one as last time, so you merge into the same person)
          <input
            type="text"
            value={returningName}
            onChange={(e) => setReturningName(e.target.value)}
            placeholder="Britt"
          />
        </label>
        <button type="submit">Identify me → Missions 🎯</button>
      </form>
    </div>
  )
}
