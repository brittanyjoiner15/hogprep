'use client'

export function StartScreen({
  onStart,
  onMissions,
}: {
  onStart: () => void
  onMissions: () => void
}) {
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
    </div>
  )
}
