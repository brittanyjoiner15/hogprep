'use client'

/**
 * ============================================================================
 * LESSON 7: FLAGS, EXPERIMENTS, AND EVENTS WITH INTENT (the quiz screen)
 * ============================================================================
 * Three PostHog systems intersect here:
 *   - the `hint-button-enabled` feature flag decides IF hints exist
 *   - the `hint-style-test` experiment decides HOW hints render
 *   - custom events (question_answered, hint_used) record what happened,
 *     with properties chosen so the HogQL queries later have something
 *     worth querying
 */

import {
  useFeatureFlagEnabled,
  useFeatureFlagVariantKey,
  usePostHog,
} from 'posthog-js/react'
import { useMemo, useRef, useState } from 'react'
import type { Question } from '@/lib/questions'
import { HINTS } from '@/lib/questions'

type Props = {
  question: Question
  index: number
  total: number
  onAnswered: (correct: boolean) => void
}

export function QuizScreen({ question, index, total, onAnswered }: Props) {
  const posthog = usePostHog()

  /**
   * FEATURE FLAG, the React way. This hook subscribes to flag state: it
   * returns undefined while flags load, then re-renders with the value.
   * That async-ness is why naive `if (posthog.isFeatureEnabled(...))` at
   * module top level is the most common flag bug in the community: it
   * runs before flags arrive and permanently sees undefined.
   */
  const hintFlagEnabled = useFeatureFlagEnabled('hint-button-enabled')

  /**
   * EXPERIMENT. An experiment IS a multivariate feature flag plus stats.
   * This hook returns the variant key: 'control' or 'test' for
   * hint-style-test (or undefined pre-load / not-in-experiment).
   *
   * EXPOSURE, the concept that decides whether your experiment has data:
   * when this hook evaluates the flag, posthog-js captures
   * $feature_flag_called with the flag key and variant. That event is how
   * the experiment knows this user was exposed to this variant. If
   * exposures show 0 while the flag "works", the exposure event is what
   * went missing: it's THE recurring experiments thread on the forum.
   */
  const hintVariant = useFeatureFlagVariantKey('hint-style-test')

  const [selected, setSelected] = useState<number | null>(null)
  const [showHint, setShowHint] = useState(false)
  const [hintWasUsed, setHintWasUsed] = useState(false)
  const [explanation, setExplanation] = useState<string | null>(null)
  const [explaining, setExplaining] = useState(false)

  // For time_taken_ms. A ref, not state: changing it shouldn't re-render.
  const startedAt = useRef(Date.now())
  useMemo(() => {
    startedAt.current = Date.now()
  }, [question.id])

  function handleHint() {
    setShowHint(true)
    setHintWasUsed(true)
    /**
     * EVENT DESIGN. Named `hint_used` (object_verb, past tense), with the
     * question id AND the experiment variant as properties. We could rely
     * on PostHog joining exposure data, but stamping the variant onto the
     * event makes breakdown queries trivial (see HOGQL_QUERIES.md #4).
     * Autocapture would record "a button was clicked" but it could never
     * know it was a HINT for THIS question under THAT variant. That gap
     * is why custom events exist.
     */
    posthog.capture('hint_used', {
      question_id: question.id,
      category: question.category,
      hint_style_variant: hintVariant ?? 'unknown',
    })
  }

  async function handleAnswer(optionIndex: number) {
    if (selected !== null) return // one answer per question
    setSelected(optionIndex)
    const correct = optionIndex === question.correctIndex
    const timeTakenMs = Date.now() - startedAt.current

    /**
     * The workhorse event. Every property here exists to power a specific
     * query later:
     *   question_id / category -> correct-rate by question (#3)
     *   correct                -> scoring, funnels
     *   time_taken_ms          -> average time per question (#5)
     *   hint_used + variant    -> does hint style affect outcomes? (#4)
     */
    posthog.capture('question_answered', {
      question_id: question.id,
      category: question.category,
      correct,
      time_taken_ms: timeTakenMs,
      hint_used: hintWasUsed,
      hint_style_variant: hintVariant ?? 'unknown',
      question_number: index + 1,
    })

    /**
     * SERVER-SIDE MIRROR: we also send the answer to /api/grade, which
     * captures a `question_graded` event with posthog-node. Same action,
     * two capture paths. Compare them in the Activity tab: the client
     * event arrives with $lib: 'web' plus rich session/device context;
     * the server event has $lib: 'posthog-node' and only what we
     * explicitly sent. Client = context-rich but blockable. Server =
     * minimal but unstoppable. Real apps use both on purpose.
     */
    fetch('/api/grade', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        questionId: question.id,
        answerIndex: optionIndex,
        // The server needs to attribute its event to the SAME person as
        // the browser events, so we pass the current distinct_id along.
        // Server code never guesses identity; it must be told.
        distinctId: posthog.get_distinct_id(),
      }),
    }).catch(() => {
      /* the client event already captured the answer; grading is a bonus */
    })

    // Wrong answer -> fetch an AI explanation (the LLM analytics lesson).
    if (!correct) {
      setExplaining(true)
      try {
        const res = await fetch('/api/explain', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            questionId: question.id,
            wrongAnswerIndex: optionIndex,
            distinctId: posthog.get_distinct_id(),
          }),
        })
        const data = await res.json()
        setExplanation(data.explanation)
      } catch {
        setExplanation(question.explanation)
      } finally {
        setExplaining(false)
      }
    }
  }

  const answered = selected !== null
  const hint = HINTS[question.id]

  return (
    <div className="card">
      <p className="progress">
        Question {index + 1} of {total} · {question.category}
      </p>
      <h2>{question.question}</h2>

      {question.options.map((opt, i) => (
        <button
          key={i}
          className={
            'option' +
            (answered && i === question.correctIndex ? ' correct' : '') +
            (answered && i === selected && i !== question.correctIndex
              ? ' wrong'
              : '')
          }
          onClick={() => handleAnswer(i)}
          disabled={answered}
        >
          {opt}
        </button>
      ))}

      {/* The flag gate. While flags load, the hook returns undefined and
          the button simply doesn't render yet: graceful, no flicker.
          Turn the flag off in PostHog and this button vanishes on the
          next flag refresh, no deploy. That's the point of flags. */}
      {hintFlagEnabled && !answered && !showHint && hint && (
        <button onClick={handleHint}>Show hint</button>
      )}

      {/* The experiment variants. Same content, different delivery.
          control -> inline box, test -> modal overlay. quiz completion
          is the experiment's metric; PostHog's stats engine judges
          whether modal hints help or hurt. */}
      {showHint && hintVariant !== 'test' && (
        <div className="hint-inline">{hint}</div>
      )}
      {showHint && hintVariant === 'test' && (
        <div className="hint-modal-backdrop" onClick={() => setShowHint(false)}>
          <div className="hint-modal" onClick={(e) => e.stopPropagation()}>
            <p>{hint}</p>
            <button onClick={() => setShowHint(false)}>Got it</button>
          </div>
        </div>
      )}

      {answered && selected !== question.correctIndex && (
        <div className="explanation">
          {explaining ? 'Asking Claude why that’s wrong…' : explanation}
        </div>
      )}
      {answered && selected === question.correctIndex && (
        <div className="explanation">Correct. {question.explanation}</div>
      )}

      {answered && (
        <p>
          <a href={question.docsUrl} target="_blank" rel="noreferrer">
            Read the docs on this
          </a>{' '}
          ·{' '}
          <button
            className="primary"
            onClick={() => onAnswered(selected === question.correctIndex)}
          >
            {index + 1 === total ? 'Finish' : 'Next question'}
          </button>
        </p>
      )}
    </div>
  )
}
