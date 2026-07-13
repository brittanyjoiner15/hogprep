'use client'

import { QUESTIONS } from '@/lib/questions'

export function ResultsScreen({
  score,
  name,
  onRestart,
  onMissions,
}: {
  score: number
  name: string | null
  onRestart: () => void
  onMissions: () => void
}) {
  return (
    <div className="card">
      <h1>
        {score} / {QUESTIONS.length}
      </h1>
      <p>
        Nice work{name ? `, ${name}` : ''}. The quiz is over but the lesson
        isn't: <b>you just generated a dataset.</b>
      </p>
      <p>Now go look at yourself in PostHog:</p>
      <ol>
        <li>
          <b>Persons</b>: find the anonymous person and your identified person.
          Did they merge?
        </li>
        <li>
          <b>Session replay</b>: watch your own session. Find the one input
          that's masked.
        </li>
        <li>
          <b>Activity</b>: compare a <code>question_answered</code> (from the
          browser) with a <code>question_graded</code> (from the server).
          Check their <code>$lib</code> property.
        </li>
        <li>
          <b>LLM analytics</b>: if you answered anything wrong (and set an
          Anthropic key), your <code>$ai_generation</code> events have tokens
          and cost attached.
        </li>
        <li>
          <b>Experiments</b>: hint-style-test should now show you as exposed
          to your variant.
        </li>
        <li>
          Open <code>HOGQL_QUERIES.md</code> and run the queries against all
          of this.
        </li>
      </ol>
      <button className="primary" onClick={onMissions}>
        Start the missions 🎯
      </button>{' '}
      <button onClick={onRestart}>
        Play again (tip: try incognito to be a NEW anonymous person)
      </button>
    </div>
  )
}
