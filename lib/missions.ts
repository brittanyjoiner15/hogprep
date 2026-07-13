/**
 * Mission content types and helpers. Same philosophy as questions.ts:
 * no PostHog in this file, it's pure content. The instrumentation for
 * missions (yes, your mission progress is ALSO tracked, of course it is)
 * lives in components/MissionsScreen.tsx.
 */
import rawMissions from '@/data/missions.json'

export type Mission = {
  id: string
  /** Where the work happens: inside PostHog's UI, or in this codebase. */
  arena: 'posthog' | 'code'
  title: string
  /** The one-liner explaining what concept this mission drills. */
  lesson: string
  steps: string[]
  docsUrl: string
}

export const MISSIONS: Mission[] = rawMissions as Mission[]
