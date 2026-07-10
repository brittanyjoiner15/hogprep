'use client'

/**
 * ============================================================================
 * LESSON 5: identify() — THE MOST MISUNDERSTOOD CALL IN POSTHOG
 * ============================================================================
 * Halfway through the quiz we ask who you are. This mimics every real app's
 * signup/login moment, and it's where most identity confusion is born.
 */

import { usePostHog } from 'posthog-js/react'
import { useState } from 'react'

export function IdentifyGate({ onDone }: { onDone: (name: string) => void }) {
  const posthog = usePostHog()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return

    /**
     * THE CALL. Three things to internalize:
     *
     * 1. The first argument is YOUR user ID: stable, unique, from your
     *    auth system. Using email as the id works but is fragile (people
     *    change emails); real apps pass their database user id. We use a
     *    slugified name because HogPrep has no real auth.
     *
     * 2. What happens in PostHog: the anonymous distinct_id this browser
     *    has been using and this new id get linked to ONE person. The
     *    anonymous person's history is merged in. From now on, events
     *    carry the new id.
     *
     * 3. What does NOT happen: past events are NOT rewritten. They keep
     *    the anonymous distinct_id forever; they're just attributed to
     *    the merged person. Query implication: counting
     *    DISTINCT distinct_id double-counts every user who identified
     *    mid-journey. See HOGQL_QUERIES.md query #6, which measures this
     *    on your own data.
     *
     * The second argument sets person properties. `$set` here is
     * equivalent to posthog.setPersonProperties({...}).
     */
    posthog.identify(name.trim().toLowerCase().replace(/\s+/g, '-'), {
      name: name.trim(),
      email: email.trim() || undefined,
      // A custom person property so you can filter/cohort by it later:
      source: 'hogprep-quiz',
    })

    console.log(
      '[HogPrep] identify() called. distinct_id is now:',
      posthog.get_distinct_id(),
      '(watch the debug panel flip)'
    )

    onDone(name.trim())
  }

  return (
    <div className="card">
      <h2>Halfway checkpoint: who are you?</h2>
      <p>
        You just spent five questions as an <b>anonymous</b> user. Look at the
        debug panel: that random UUID is your anonymous distinct_id. Submitting
        this form calls <code>posthog.identify()</code>, exactly like logging
        into a real app. Watch what changes down there (and what doesn't).
      </p>
      <form onSubmit={handleSubmit}>
        <label>
          Name (becomes your distinct_id)
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Britt"
            required
          />
        </label>
        {/**
         * LESSON 6 (small but important): ph-no-capture.
         * maskAllInputs is false in this app so replays show your quiz
         * clicks, but this email field is individually masked. After your
         * first session, watch your own replay: everything is visible
         * EXCEPT this input, which renders as a placeholder block. That's
         * per-element privacy, and the same class also excludes elements
         * from autocapture.
         */}
        <label className="ph-no-capture">
          Email (optional, masked in session replay on purpose)
          <input
            type="email"
            className="ph-no-capture"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />
        </label>
        <button className="primary" type="submit">
          Identify me
        </button>
      </form>
    </div>
  )
}
