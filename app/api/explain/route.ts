/**
 * ============================================================================
 * LESSON 9: LLM ANALYTICS ($ai_generation) — the AI explanation API
 * ============================================================================
 * When you answer wrong, this route asks Claude for a short explanation.
 * The interesting part isn't the LLM call, it's the WRAPPER: @posthog/ai
 * wraps the Anthropic client so every call automatically captures an
 * $ai_generation event with model, latency, token counts, and cost.
 *
 * WHAT TO GO LOOK AT after you've missed a question or two:
 * PostHog > LLM analytics. Each generation shows:
 *   - $ai_input_tokens / $ai_output_tokens (from the provider response)
 *   - $ai_latency
 *   - $ai_total_cost_usd — COMPUTED BY POSTHOG, not the provider. PostHog
 *     matches ($ai_provider, $ai_model) against OpenRouter's pricing
 *     database first, then a manually-maintained fallback list. When
 *     OpenRouter's price differs from your negotiated/direct price, your
 *     dashboard drifts: that's quiz question #10, and it comes from a
 *     real July 2026 forum thread ("Incorrect Anthropic Pricing"). The
 *     fix is sending $ai_*_token_price override properties.
 *   - the full prompt/response pair (so treat LLM analytics access like
 *     log access: it can contain user data)
 */
import { NextRequest, NextResponse } from 'next/server'
import { getPostHogServer } from '@/lib/posthog-server'
import { QUESTIONS } from '@/lib/questions'

export async function POST(req: NextRequest) {
  const { questionId, wrongAnswerIndex, distinctId } = await req.json()

  const question = QUESTIONS.find((q) => q.id === questionId)
  if (!question || typeof wrongAnswerIndex !== 'number') {
    return NextResponse.json({ error: 'bad request' }, { status: 400 })
  }

  /**
   * GRACEFUL DEGRADATION: no Anthropic key -> static explanation from
   * questions.json. The app must never require the AI to function; the AI
   * is garnish. (Also a decent pattern to name-drop in DevRel contexts:
   * instrument the fancy path, keep a boring fallback.)
   */
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({
      explanation: question.explanation + '\n\n(Static fallback: set ANTHROPIC_API_KEY to get AI explanations and $ai_generation events.)',
    })
  }

  try {
    /**
     * Dynamic import so the app builds and runs fine without the AI deps
     * configured. `Anthropic` here is @posthog/ai's wrapped version of
     * the official Anthropic client: same API surface, plus a `posthog`
     * constructor arg and per-call posthogDistinctId/posthogProperties.
     * The wrapper is what emits $ai_generation automatically: no manual
     * event building.
     */
    const { Anthropic } = await import('@posthog/ai')
    const anthropic = new Anthropic({
      apiKey: process.env.ANTHROPIC_API_KEY,
      posthog: getPostHogServer(),
    })

    const msg = await anthropic.messages.create({
      /**
       * Haiku: the cheap, fast tier. A 150-token explanation costs
       * fractions of a cent, and cost is precisely the thing we're here
       * to observe in LLM analytics.
       */
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 300,
      messages: [
        {
          role: 'user',
          content: `A learner answered a PostHog quiz question wrong. In 2-4 sentences, explain why their choice is wrong and why the correct answer is right. Be direct and friendly, no preamble.

Question: ${question.question}
Their (wrong) answer: ${question.options[wrongAnswerIndex]}
Correct answer: ${question.options[question.correctIndex]}
Reference explanation: ${question.explanation}`,
        },
      ],
      /**
       * These two params are the PostHog half of the call:
       * posthogDistinctId ties the $ai_generation event to the SAME
       * person taking the quiz (so you can go from a person's profile to
       * their AI spend), and posthogProperties let you slice LLM
       * analytics by your own dimensions, e.g. cost per question_id.
       */
      posthogDistinctId: distinctId || 'anonymous-explainer',
      posthogProperties: {
        question_id: question.id,
        feature: 'wrong_answer_explanation',
      },
    })

    // The SDK's return type is a union with the streaming variant (we
    // didn't pass stream: true, but TypeScript can't know that), so
    // narrow before touching .content.
    const text =
      'content' in msg && msg.content[0]?.type === 'text'
        ? msg.content[0].text
        : question.explanation

    return NextResponse.json({ explanation: text })
  } catch (err) {
    console.error('[HogPrep] AI explanation failed:', err)
    // The static explanation is always good enough to keep the quiz moving.
    return NextResponse.json({ explanation: question.explanation })
  }
}
