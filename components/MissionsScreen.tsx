'use client'

/**
 * ============================================================================
 * MISSIONS: guided exercises, and (naturally) another instrumentation lesson
 * ============================================================================
 * The missions themselves live in data/missions.json. This component is the
 * checklist UI, but true to this project, the interesting part is the events:
 *
 *   mission_opened ──> mission_step_completed (xN) ──> mission_completed
 *
 * ...which is EXACTLY the same shape as the quiz funnel (started -> answered
 * -> completed). Once you see the started/progressed/finished pattern, you'll
 * instrument every feature this way. Build a funnel on these events too:
 * mission_opened -> mission_completed, broken down by mission_id, tells you
 * which missions people abandon.
 *
 * PERSISTENCE NOTE: checked steps are stored in localStorage, which is
 * per-browser, exactly like your anonymous distinct_id. Clear site data or
 * switch browsers and your mission progress is gone locally... but the
 * mission_step_completed EVENTS in PostHog are forever. Local state is
 * ephemeral; ingested events are immutable. Same lesson as identity, again.
 */

import { usePostHog } from 'posthog-js/react'
import { useEffect, useState } from 'react'
import type { Mission } from '@/lib/missions'
import { MISSIONS } from '@/lib/missions'

const STORAGE_KEY = 'hogprep_mission_progress'

/** missionId -> array of completed step indices */
type Progress = Record<string, number[]>

function loadProgress(): Progress {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
  } catch {
    return {}
  }
}

export function MissionsScreen({ onBack }: { onBack: () => void }) {
  const posthog = usePostHog()
  const [progress, setProgress] = useState<Progress>({})
  const [openId, setOpenId] = useState<string | null>(null)

  /**
   * localStorage isn't available during server rendering, so we hydrate
   * progress in an effect after mount. (posthog-js solves this same
   * problem for the distinct_id: it can't know who you are until it's
   * running in a real browser.)
   */
  useEffect(() => {
    setProgress(loadProgress())
  }, [])

  function save(next: Progress) {
    setProgress(next)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  }

  function handleOpen(mission: Mission) {
    const opening = openId !== mission.id
    setOpenId(opening ? mission.id : null)
    if (opening) {
      /**
       * Captured on EXPAND, not on page load. If we fired one event per
       * mission the moment this screen rendered, "mission_opened" would
       * mean "the list existed", not "a human showed intent". Events
       * should record intent, at the moment of intent.
       */
      posthog.capture('mission_opened', {
        mission_id: mission.id,
        arena: mission.arena,
        steps_completed: (progress[mission.id] ?? []).length,
        total_steps: mission.steps.length,
      })
    }
  }

  function handleToggleStep(mission: Mission, stepIndex: number) {
    const done = progress[mission.id] ?? []
    const isChecked = done.includes(stepIndex)

    if (isChecked) {
      /**
       * Unchecking updates LOCAL state only, no "uncapture" event, because
       * there's no such thing: ingested events are immutable. If you need
       * reversible state in PostHog, that's what person/group PROPERTIES
       * are for; events are the append-only log of what happened.
       */
      save({ ...progress, [mission.id]: done.filter((i) => i !== stepIndex) })
      return
    }

    const nextDone = [...done, stepIndex]
    save({ ...progress, [mission.id]: nextDone })

    posthog.capture('mission_step_completed', {
      mission_id: mission.id,
      arena: mission.arena,
      // 1-based in the event even though the code is 0-based: properties
      // are for the humans reading charts, not for array indexing.
      step_number: stepIndex + 1,
      steps_completed: nextDone.length,
      total_steps: mission.steps.length,
    })

    if (nextDone.length === mission.steps.length) {
      /**
       * The funnel-end event, same double duty as quiz_completed: it ends
       * this mission's funnel AND is the obvious metric if you ever wanted
       * to A/B test mission copy. One well-named event, many uses.
       */
      posthog.capture('mission_completed', {
        mission_id: mission.id,
        arena: mission.arena,
        total_steps: mission.steps.length,
      })
    }
  }

  const arenas: { key: Mission['arena']; heading: string; blurb: string }[] = [
    {
      key: 'posthog',
      heading: 'In PostHog',
      blurb: 'No code changes. Just you, the UI, and the data the quiz already generated.',
    },
    {
      key: 'code',
      heading: 'In code (and PostHog)',
      blurb: 'Small edits to this repo, high lesson density. Read the tutorial comments as you go.',
    },
  ]

  const totalDone = MISSIONS.filter(
    (m) => (progress[m.id] ?? []).length === m.steps.length
  ).length

  return (
    <div>
      <div className="card">
        <h1>Missions 🎯</h1>
        <p>
          Guided exercises that turn quiz data into PostHog skills. Check off
          steps as you go; progress is saved in this browser.{' '}
          <b>
            {totalDone} / {MISSIONS.length} complete.
          </b>
        </p>
        <p className="progress">
          Meta-lesson: every checkbox you tick fires a{' '}
          <code>mission_step_completed</code> event. After a few missions, go
          build the mission funnel in PostHog. Yes, you're the dataset again.
        </p>
        <button onClick={onBack}>← Back</button>
      </div>

      {arenas.map((arena) => (
        <div key={arena.key}>
          <h2>{arena.heading}</h2>
          <p className="progress">{arena.blurb}</p>
          {MISSIONS.filter((m) => m.arena === arena.key).map((mission) => {
            const done = progress[mission.id] ?? []
            const complete = done.length === mission.steps.length
            const isOpen = openId === mission.id
            return (
              <div key={mission.id} className="card mission">
                <button
                  className="mission-header"
                  onClick={() => handleOpen(mission)}
                >
                  <span>
                    {complete ? '✅' : '⬜️'} <b>{mission.title}</b>
                  </span>
                  <span className="progress">
                    {done.length}/{mission.steps.length} {isOpen ? '▾' : '▸'}
                  </span>
                </button>
                {isOpen && (
                  <div className="mission-body">
                    <p className="mission-lesson">{mission.lesson}</p>
                    <ol className="mission-steps">
                      {mission.steps.map((step, i) => (
                        <li key={i}>
                          <label
                            className={
                              'mission-step' +
                              (done.includes(i) ? ' done' : '')
                            }
                          >
                            <input
                              type="checkbox"
                              checked={done.includes(i)}
                              onChange={() => handleToggleStep(mission, i)}
                            />
                            <span>{step}</span>
                          </label>
                        </li>
                      ))}
                    </ol>
                    <a href={mission.docsUrl} target="_blank" rel="noreferrer">
                      Read the docs on this
                    </a>
                    {complete && (
                      <p className="mission-done-note">
                        Mission complete. A <code>mission_completed</code>{' '}
                        event just shipped. Go find it in Activity.
                      </p>
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}
