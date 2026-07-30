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
import { after } from 'next/server'
import { SeverityNumber } from '@opentelemetry/api-logs'
import { loggerProvider } from '@/instrumentation'
import { getPostHogServer } from '@/lib/posthog-server'
import { QUESTIONS } from '@/lib/questions'

/**
 * LESSON 10 (continued from instrumentation.ts): a named logger from the
 * process-wide provider. The name shows up on every record, so use one
 * logger per module/route and filtering gets easy.
 */
const logger = loggerProvider.getLogger('api/grade')

export async function POST(req: NextRequest) {
  /**
   * FLUSH OR LOSE THEM: after() runs once the response has been sent but
   * BEFORE the serverless function freezes. forceFlush() drains the
   * batch processor so the records actually reach PostHog. See
   * instrumentation.ts for why skipping this makes logs "randomly"
   * disappear in production.
   */
  after(async () => {
    await loggerProvider.forceFlush()
  })

  const { questionId, answerIndex, distinctId } = await req.json()

  const question = QUESTIONS.find((q) => q.id === questionId)
  if (!question || typeof answerIndex !== 'number' || !distinctId) {
    /**
     * STRUCTURED, NOT STRINGLY: attributes are key-value pairs you can
     * filter on in PostHog > Logs (severity:WARN, question_id:...).
     * Compare with mashing everything into one string — which you can
     * only ever grep, never facet.
     */
    logger.emit({
      /**
       * A STRUCTURED BODY: OTel log bodies aren't limited to strings —
       * they can be a whole key-value map. PostHog renders a map body as
       * JSON in the message column, GCP-logging style: you get a
       * scannable summary of the request in the list view instead of a
       * one-liner you have to expand. Keep a `message` key so there's
       * still a human-readable headline inside it.
       */
      body: {
        message: 'Grade request rejected: malformed payload',
        endpoint: '/api/grade',
        question_id: String(questionId ?? 'missing'),
        has_distinct_id: Boolean(distinctId),
      },
      severityNumber: SeverityNumber.WARN,
      severityText: 'WARN',
      attributes: {
        endpoint: '/api/grade',
        question_id: String(questionId ?? 'missing'),
        has_distinct_id: Boolean(distinctId),
      },
    })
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
   * LOGS AND EVENTS, SIDE BY SIDE: the capture() above feeds analytics
   * (funnels, trends, person profiles). This log record feeds debugging
   * ("what did the server actually do for this request?"). Including
   * posthogDistinctId as an attribute is what lets PostHog link the
   * log line to the same person — logs with a matching distinct id
   * surface on the person profile's Logs tab next to their events.
   * The key must be EXACTLY posthogDistinctId (camelCase): snake_case
   * variants like posthog_distinct_id are not recognized unless you
   * reconfigure the project's logs_distinct_id_attribute_key.
   */
  logger.emit({
    /**
     * BODY vs ATTRIBUTES — why both, when they hold the same data?
     *   - body: what you SEE in the list view. A map body renders as a
     *     JSON summary (like GCP's SUMMARY column), so the interesting
     *     fields are visible without expanding each row.
     *   - attributes: what you FILTER on. PostHog's attribute filters
     *     and facets work on attributes, not on keys inside the body.
     * Duplicating the fields buys you both. Cheap, and worth it.
     */
    body: {
      message: `Question graded: ${question.id} (${correct ? 'correct' : 'wrong'})`,
      question_id: question.id,
      category: question.category,
      correct,
      strict_grading: strictGrading ?? false,
      distinct_id: distinctId,
    },
    severityNumber: SeverityNumber.INFO,
    severityText: 'INFO',
    attributes: {
      endpoint: '/api/grade',
      question_id: question.id,
      category: question.category,
      correct,
      strict_grading: strictGrading ?? false,
      posthogDistinctId: distinctId,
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
