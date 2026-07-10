/**
 * ============================================================================
 * LESSON 8: SERVER-SIDE CAPTURE + A LOCALLY-EVALUATED FLAG (grading API)
 * ============================================================================
 * The browser already captured question_answered, so why grade on the
 * server too? Because this route demonstrates the two things only a server
 * can give you:
 *
 *   1. UNBLOCKABLE CAPTURE: no ad blocker will ever stop the
 *      question_graded event, because the user's browser never sends it.
 *      For business-critical events (orders, signups), this is the answer
 *      to the ad-blocker threads in next.config.mjs.
 *
 *   2. TRUSTED LOGIC: the client is never authoritative. Here the server
 *      re-checks the answer itself. (In a quiz it's cute; in billing it's
 *      mandatory.)
 */
import { NextRequest, NextResponse } from 'next/server'
import { getPostHogServer } from '@/lib/posthog-server'
import { QUESTIONS } from '@/lib/questions'

export async function POST(req: NextRequest) {
  const { questionId, answerIndex, distinctId } = await req.json()

  const question = QUESTIONS.find((q) => q.id === questionId)
  if (!question || typeof answerIndex !== 'number' || !distinctId) {
    return NextResponse.json({ error: 'bad request' }, { status: 400 })
  }

  const posthog = getPostHogServer()
  const correct = answerIndex === question.correctIndex

  /**
   * A SERVER-SIDE FLAG CHECK. If POSTHOG_PERSONAL_API_KEY is set, this is
   * evaluated LOCALLY: zero network calls, instant, using the flag
   * definitions the client polls for (see lib/posthog-server.ts for the
   * billing math on that polling). Without the personal key it falls back
   * to one HTTPS call to /flags per check.
   *
   * Note we must PASS the distinctId: the server has no cookie jar, no
   * localStorage. Server-side identity is always explicit. Forgetting
   * this and passing a random/constant id is why people's server-side
   * flags "ignore my rollout percentage": percentage rollouts hash the
   * distinct_id, so garbage in, garbage out.
   */
  const strictGrading = await posthog.isFeatureEnabled(
    'strict-grading-enabled',
    distinctId
  )

  /**
   * SERVER-SIDE CAPTURE. Shape differences from the browser SDK worth
   * noticing in the Activity tab afterwards:
   *   - $lib will be 'posthog-node', not 'web'
   *   - no session id, no device context, no autocaptured anything:
   *     server events carry ONLY what you put in properties
   *   - attribution to a person happens purely via distinctId
   */
  posthog.capture({
    distinctId,
    event: 'question_graded',
    properties: {
      question_id: question.id,
      category: question.category,
      correct,
      strict_grading: strictGrading ?? false,
      graded_by: 'server',
    },
  })

  /**
   * strict-grading-enabled is a real flag in the project (default OFF).
   * Flip it on in PostHog and this route stops returning the explanation
   * text on wrong answers: a server behavior change with no deploy.
   * That's the flag lesson, server edition.
   */
  return NextResponse.json({
    correct,
    explanation: strictGrading ? null : question.explanation,
  })
}
