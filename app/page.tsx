'use client'

/**
 * ============================================================================
 * THE QUIZ STATE MACHINE (start -> questions 1-5 -> identify -> 6-10 -> done)
 * ============================================================================
 * Plain React state; the interesting parts are the lifecycle events. A quiz
 * "funnel" needs unambiguous start and end events, captured at the moment
 * the thing actually happens:
 *
 *   quiz_started ──> question_answered (x10) ──> quiz_completed
 *
 * HOGQL_QUERIES.md #2 builds the funnel from exactly these three events.
 * Users who bail mid-quiz appear as drop-off between steps: that's the
 * entire art of funnel instrumentation, miniaturized.
 */

import { usePostHog } from 'posthog-js/react'
import { useRef, useState } from 'react'
import { DebugPanel } from '@/components/DebugPanel'
import { IdentifyGate } from '@/components/IdentifyGate'
import { MissionsScreen } from '@/components/MissionsScreen'
import { QuizScreen } from '@/components/QuizScreen'
import { ResultsScreen } from '@/components/ResultsScreen'
import { StartScreen } from '@/components/StartScreen'
import { IDENTIFY_AFTER, QUESTIONS } from '@/lib/questions'

type Phase = 'start' | 'quiz' | 'identify' | 'done' | 'missions'

export default function Home() {
  const posthog = usePostHog()
  const [phase, setPhase] = useState<Phase>('start')
  const [current, setCurrent] = useState(0)
  const [score, setScore] = useState(0)
  const [name, setName] = useState<string | null>(null)
  const quizStartedAt = useRef<number>(0)
  // Missions can be entered from the start screen or the results screen;
  // remember which one so Back returns you there.
  const missionsReturnTo = useRef<Phase>('start')

  function handleStart() {
    quizStartedAt.current = Date.now()
    /**
     * Lifecycle event #1. total_questions is a property instead of being
     * baked into the event name (never `quiz_started_10q`!) so the same
     * event survives content changes and stays queryable.
     */
    posthog.capture('quiz_started', { total_questions: QUESTIONS.length })
    setPhase('quiz')
  }

  function handleAnswered(correct: boolean) {
    const newScore = correct ? score + 1 : score
    setScore(newScore)

    const isLast = current + 1 === QUESTIONS.length
    if (isLast) {
      /**
       * Lifecycle event #2. Also the PRIMARY METRIC of the
       * hint-style-test experiment: the experiment compares how many
       * exposed users in each variant reach this event. One event doing
       * double duty (funnel end + experiment goal) is normal and good:
       * metrics should reuse your real instrumentation, not need bespoke
       * events.
       */
      posthog.capture('quiz_completed', {
        score: newScore,
        total_questions: QUESTIONS.length,
        duration_ms: Date.now() - quizStartedAt.current,
        identified_during_quiz: name !== null,
      })
      setPhase('done')
      return
    }

    // Pause for the identity lesson after question IDENTIFY_AFTER.
    if (current + 1 === IDENTIFY_AFTER && name === null) {
      setCurrent(current + 1)
      setPhase('identify')
      return
    }

    setCurrent(current + 1)
  }

  function handleIdentified(enteredName: string) {
    setName(enteredName)
    setPhase('quiz')
  }

  function handleOpenMissions(from: Phase) {
    missionsReturnTo.current = from
    setPhase('missions')
  }

  // Identify from the start screen (returning user shortcut): record the
  // name so the identify gate is skipped if a quiz happens later, then go
  // straight to missions.
  function handleIdentifiedFromStart(enteredName: string) {
    setName(enteredName)
    handleOpenMissions('start')
  }

  function handleRestart() {
    /**
     * NOT calling posthog.reset() here, deliberately: replaying as the
     * same person shows you repeat-user analytics. reset() is what a
     * LOGOUT should call: it wipes the stored distinct_id and starts a
     * brand-new anonymous person. Forgetting reset() on logout is how
     * two different customers on one laptop get merged into one person,
     * a genuinely nasty (and common) data bug. Want a fresh person
     * without incognito? Run posthog.reset() in the console.
     */
    setPhase('start')
    setCurrent(0)
    setScore(0)
  }

  return (
    <main>
      {phase === 'start' && (
        <StartScreen
          onStart={handleStart}
          onMissions={() => handleOpenMissions('start')}
          onIdentified={handleIdentifiedFromStart}
        />
      )}
      {phase === 'quiz' && (
        <QuizScreen
          // key forces a remount per question, resetting per-question
          // state (selected answer, hint, timer) the React-idiomatic way.
          key={QUESTIONS[current].id}
          question={QUESTIONS[current]}
          index={current}
          total={QUESTIONS.length}
          onAnswered={handleAnswered}
        />
      )}
      {phase === 'identify' && <IdentifyGate onDone={handleIdentified} />}
      {phase === 'done' && (
        <ResultsScreen
          score={score}
          name={name}
          onRestart={handleRestart}
          onMissions={() => handleOpenMissions('done')}
        />
      )}
      {phase === 'missions' && (
        <MissionsScreen onBack={() => setPhase(missionsReturnTo.current)} />
      )}
      <DebugPanel identified={name !== null} />
    </main>
  )
}
