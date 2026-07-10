/**
 * Quiz content types and helpers. No PostHog in this file on purpose:
 * it's here so you can see the boundary between "app code" and
 * "instrumentation code". Everything analytics-related lives in
 * providers.tsx, the components, and the API routes.
 */
import rawQuestions from '@/data/questions.json'

export type Question = {
  id: string
  category: string
  question: string
  options: string[]
  correctIndex: number
  explanation: string
  docsUrl: string
}

export const QUESTIONS: Question[] = rawQuestions as Question[]

/**
 * Hints for the flag/experiment lesson. The Hint button is gated by the
 * `hint-button-enabled` feature flag, and HOW the hint renders (inline vs
 * modal) is decided by the `hint-style-test` experiment. The hint content
 * itself nudges without revealing the answer.
 */
export const HINTS: Record<string, string> = {
  'identity-merge': 'Events in PostHog are immutable once ingested. Think about what identify() can and cannot change retroactively.',
  'identity-anon-profiles': 'The setting is called person_profiles for a reason: it controls who gets a person PROFILE, not who gets events.',
  'proxy-ublock': 'Your proxy changed the domain. What part of the URL did it NOT change?',
  'replay-recorder': 'recorder.js is lazy-loaded on command. Whose command: your code, or the server config?',
  'flags-billing-math': 'One poll bills as 10 requests. 30 seconds between polls. Do the multiplication for a full day.',
  'flags-called-event': 'The name is literal: the flag was CALLED. Now, which PostHog product needs to know exactly who had a flag called for them?',
  'experiment-exposure': 'An experiment can only compare users it KNOWS saw each variant. What tells it that?',
  'replay-masking': 'It is a CSS class, and PostHog also uses it to exclude elements from autocapture.',
  'hogql-unique-users': 'One column exists only for identified users. The other exists for everyone but double-counts identity changes. You need both.',
  'ai-cost-matching': 'PostHog does not hardcode every provider price sheet. Where would a neutral, multi-provider price list come from?',
}

/** After this many questions, the quiz pauses and asks who you are
 *  (the identify() lesson). */
export const IDENTIFY_AFTER = 5
