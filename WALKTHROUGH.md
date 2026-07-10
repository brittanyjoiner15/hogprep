# WALKTHROUGH: read the code in this order

Each stop says what to read, what to internalize, and asks a **check-yourself** question. Answer out loud (or to Claude, who will grade you) before moving on. The big block comments in each file are the actual lesson; this file is the map.

---

## Stop 1: `next.config.mjs` — the reverse proxy

The `/ingest` rewrites and the giant comment about ad blockers. Internalize: proxying beats DOMAIN blocking; PATH-pattern blocking still gets through; server-side capture is the endgame for critical events.

**Check yourself:** a user says "I set up a CloudFront proxy and events still don't arrive for some users, but feature flags work fine." What's your first hypothesis, and what would you have them check in devtools?

## Stop 2: `app/providers.tsx` — initializing posthog-js

Every init option, but especially `api_host: '/ingest'`, `ui_host`, pinned `defaults` (and what `person_profiles: 'identified_only'` implies), and the replay debug checklist comment.

**Check yourself:** with identified_only defaults, a site gets 10,000 anonymous visitors and 200 sign in. How many person profiles exist? Where did the other 9,800 go, and are their events queryable?

## Stop 2b: `app/PostHogPageView.tsx` — the pageview war story

This file exists because automatic pageview capture actually failed during the build of this app: $pageleave events arrived in PostHog with zero $pageview events. Read the header comment for the full story and why manual router-based capture is PostHog's documented Next.js pattern.

**Check yourself:** a user says "web analytics shows sessions and bounce data but my pageview counts are way too low, and I'm on Next.js." What do you suspect, and what's the fix? Bonus: why does $pageleave still work automatically when $pageview didn't?

## Stop 3: `app/page.tsx` — lifecycle events

The state machine and the three lifecycle events (quiz_started, quiz_completed, and the per-question events living in QuizScreen). Note the comment on `handleRestart` about `posthog.reset()`.

**Check yourself:** why does quiz_completed carry `score` and `duration_ms` as properties instead of being three events (quiz_completed_high_score etc.)? And what data bug appears if a shared laptop's logout button doesn't call reset()?

## Stop 4: `components/DebugPanel.tsx` — the SDK's live state

distinct_id, session_id, replay status, flag values, and the comment about flags loading asynchronously.

**Check yourself:** a user reports "my feature flag returns undefined on page load but works after refresh." What's happening, and what's the React-idiomatic fix?

## Stop 5: `components/IdentifyGate.tsx` — identify()

The three-part comment on the identify call: what the first argument should be, what merging does, what it does NOT do. Plus `ph-no-capture` on the email field.

**Check yourself:** a user identified with their email, then changed emails, and now analytics shows two people. What did they use as the identify argument that they shouldn't have, and what should it have been?

## Stop 6: `components/QuizScreen.tsx` — flags, experiments, events

The two hooks (`useFeatureFlagEnabled`, `useFeatureFlagVariantKey`), the exposure comment, and the property design on question_answered / hint_used.

**Check yourself:** define "exposure" in one sentence. Then: an experiment shows 0 exposures but $feature_flag_called events exist in Activity. Name two possible causes.

## Stop 7: `lib/posthog-server.ts` — posthog-node and the billing math

The POLL_INTERVAL_MS comment (do the math yourself), the singleton guard, and flushAt/shutdown batching notes.

**Check yourself:** a team on AWS Lambda complains their flag bill is 100x their traffic. Walk the chain: what is Lambda doing to the SDK, and what are their three options?

## Stop 8: `app/api/grade/route.ts` — server-side capture and flags

Why the server re-grades, why distinctId must be passed explicitly, and how the strict-grading-enabled flag changes server behavior with no deploy.

**Check yourself:** why do percentage rollouts specifically break when server code passes a random UUID as distinct_id on every request?

## Stop 9: `app/api/explain/route.ts` — LLM analytics

The @posthog/ai wrapper, posthogDistinctId/posthogProperties, and the cost-matching comment (OpenRouter first, overrides via $ai_*_token_price).

**Check yourself:** your CFO says the LLM cost dashboard doesn't match the Anthropic invoice. Give the likely cause and the fix in two sentences.

## Stop 10: `HOGQL_QUERIES.md` — run them all

Especially #6 (watch your own identity merge), #7 vs #8 (right vs wrong unique users).

**Check yourself:** without looking, write the coalesce expression for unique users over mixed traffic, and explain both halves.

---

## Final boss

Close everything and answer from memory:

1. Trace one `question_answered` event's full journey: browser click → which URL path → whose server → which table, and every place it could have died along the way.
2. Your CEO asks "how many unique people used the product this week?" Give the query AND the two wrong answers you avoided.
3. A community member posts: "PostHog works locally but no events in production." List your first four questions for them, in order.

When you can do the final boss cold, tell Claude to grade your Practice Reps. You're ready.
