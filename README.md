<div align="center">

# 🦔 HogPrep

### Learn PostHog by getting analyzed by PostHog

[![Next.js](https://img.shields.io/badge/Next.js-14-black?logo=next.js&logoColor=white)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![PostHog](https://img.shields.io/badge/PostHog-instrumented-F54E00?logo=posthog&logoColor=white)](https://posthog.com)
[![Claude](https://img.shields.io/badge/AI%20explanations-Claude-D97757?logo=anthropic&logoColor=white)](https://www.anthropic.com)
[![Hedgehog Approved](https://img.shields.io/badge/hedgehog-approved-brightgreen)](https://posthog.com)

```
        .;;,
       ;;;;;;,    🦔  "every answer you submit
      ;;;;;;;;;,       becomes an event, friend"
     ;;;;;(o);;;;
      ;;;;;;;;;__)
       ''''''''
```

</div>

A quiz app that teaches you PostHog **by being instrumented with PostHog**. You answer questions about the concepts the PostHog community actually asks about (identity, reverse proxies, feature flags, session replay, experiments, HogQL, LLM analytics), while the app demonstrates every one of those concepts on you, live.

Built as a learning project. The code is deliberately over-commented: read it like a tutorial. Start with `WALKTHROUGH.md` for the guided tour.

## 🔬 What's instrumented

| Mechanic                                       | Concept it teaches                                               | Where                                             |
| ---------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------- |
| PostHog loads via `/ingest` rewrite            | Reverse proxies + ad blocker limits                              | `next.config.mjs`                                 |
| Manual `$pageview` capture from the router     | Why SPA pageviews go missing (real bug hit during this build)    | `app/PostHogPageView.tsx`                         |
| Anonymous play, then `identify()` after Q5     | The identity/persons model                                       | `components/IdentifyGate.tsx`                     |
| Live panel showing distinct_id, session, flags | Making SDK state visible                                         | `components/DebugPanel.tsx`                       |
| Hint button gated by `hint-button-enabled`     | Feature flags                                                    | `components/QuizScreen.tsx`                       |
| Hint style A/B (`hint-style-test`)             | Experiments + exposure                                           | `components/QuizScreen.tsx`                       |
| Server-side grading + `question_graded` event  | posthog-node, unblockable capture, local evaluation billing math | `app/api/grade/route.ts`, `lib/posthog-server.ts` |
| Replay on, email field masked                  | Session replay + privacy                                         | `app/providers.tsx`, `IdentifyGate.tsx`           |
| AI wrong-answer explanations                   | LLM analytics ($ai_generation)                                   | `app/api/explain/route.ts`                        |
| Query pack for your own data                   | HogQL                                                            | `HOGQL_QUERIES.md`                                |

## 🚀 Setup

1. **PostHog project.** Use a dedicated project so quiz data doesn't pollute anything real. In PostHog: project switcher (top left) > New project > name it `HogPrep`.
2. **Keys.** Copy `.env.local.example` to `.env.local` and fill in:
   - `NEXT_PUBLIC_POSTHOG_KEY`: the new project's API key (Settings > Project > Project API key, starts with `phc_`).
   - `POSTHOG_PERSONAL_API_KEY` (optional but recommended): Settings > User > Personal API keys > Create, scope `feature_flag:read`. Unlocks local evaluation in the grade API.
   - `ANTHROPIC_API_KEY` (optional): enables AI explanations and LLM analytics data. Without it you get static explanations.
3. **Flags and experiment.** In the HogPrep project create:
   - Feature flag `hint-button-enabled`, boolean, rolled out to 100%.
   - Feature flag `strict-grading-enabled`, boolean, rolled out to 0% (you'll flip it later as an exercise).
   - Experiment `hint-style-test` with control/test variants (50/50), primary metric: count of `quiz_completed`. Launch it.
     (If Claude set these up for you via MCP, they already exist; check Feature flags and Experiments in the app.)
4. **Replay.** Settings > Session replay > enable "Record user sessions", sampling 100%.
5. **Run it.**

```bash
npm install
npm run dev
# open http://localhost:3000
```

## 🎮 Your first session (the 45-minute script)

**Round 1: anonymous.** Open a normal window. Note the debug panel's random UUID distinct_id. Answer the first 5 questions but close the tab at the identify screen. You are now a drop-off in the funnel and an anonymous-forever person in PostHog.

**Round 2: identified.** Reopen, play the whole quiz, enter your name at the checkpoint, and watch the debug panel's distinct_id flip mid-session. Miss at least one question on purpose (AI explanation → $ai_generation event).

**Round 3: adversarial.** Install/enable uBlock Origin, reload, play a few questions with devtools > Network open, filtered to `ingest`. See what still gets through and what dies. Note that `question_graded` (server-side) survives no matter what.

**Then go look at everything (in PostHog):**

1. **Activity**: find `question_answered` ($lib: web) next to `question_graded` ($lib: posthog-node). Compare their property lists. (~5 min)
2. **People**: find your anonymous person from Round 1 and your identified person from Round 2. Open the identified one: two distinct_ids, one person. (~5 min)
3. **Session replay**: watch Round 2. Find the masked email input. Check `window.posthog.sessionRecording.status` in the console while a session records. (~10 min)
4. **Experiments**: hint-style-test should show you as exposed. Which variant did you get? (~5 min)
5. **LLM analytics**: your wrong answers, with token counts, latency, cost, and the full prompt. (~5 min)
6. **SQL**: run queries 1, 6, 7, and 8 from `HOGQL_QUERIES.md`. Query 8 is wrong on purpose; make sure you can say why. (~15 min)

## 🎯 Missions

The app has a **Missions** screen (button on the start and results screens): 13 guided exercises with step-by-step checklists, covering dashboards, actions, cohorts, correlation, alerts, annotations, the toolbar, web analytics, surveys, group analytics, error tracking, webhook destinations, and identity. Progress saves in your browser, and (of course) every checkbox fires a `mission_step_completed` event, so the missions generate their own funnel to analyze. Content lives in `data/missions.json`.

## 💪 Exercises once that's done

- Flip `strict-grading-enabled` ON in PostHog and answer a question wrong: the server stops returning explanations, no deploy. Flip it back.
- Turn `hint-button-enabled` OFF and watch the hint button vanish on the next flag refresh.
- Set replay sampling to 0%, play a round, and observe the debug panel's replay status: you've just reproduced the most common "replay is broken" forum thread on purpose.
- Run `posthog.reset()` in the console, play again, and explain the new person that appears (this is what logout should do).
- Break the proxy on purpose: change `api_host` to `'/wrong'` and narrate the failure you see in the Network tab. Being able to recognize this failure mode from a user's description is community-answer superpower #1.
- Set `debug: true` in `app/providers.tsx` and read the console narration for one full quiz.
