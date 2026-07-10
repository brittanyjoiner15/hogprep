# HogQL reps: query your own quiz data

Run these in PostHog > SQL (or a SQL insight). Each query has a purpose and a "notice this" note. Do them in order; they build on each other. HogQL is ClickHouse SQL with PostHog conveniences: `events` is the main table, `properties.foo` reads event properties, `person.properties.foo` reads person properties.

Play the quiz at least twice (once anonymous-only, once identifying) before running these, or several will be boring.

---

## 1. What events do I even have?

```sql
SELECT event, count() AS volume
FROM events
WHERE timestamp >= now() - INTERVAL 7 DAY
GROUP BY event
ORDER BY volume DESC
```

Notice: your custom events (quiz_started, question_answered...) next to PostHog's built-ins ($pageview, $feature_flag_called, $ai_generation...). The `$` prefix marks PostHog-generated events and properties. Also notice question_graded, which arrived via posthog-node: same table, no matter which SDK sent it.

## 2. The quiz funnel (started -> answered -> completed)

```sql
SELECT
  countIf(event = 'quiz_started') AS started,
  countIf(event = 'question_answered') AS answers,
  countIf(event = 'quiz_completed') AS completed
FROM events
WHERE timestamp >= now() - INTERVAL 7 DAY
```

Notice: this counts EVENTS, not USERS, so it's not a real funnel yet. Build the real one in the UI too: Insights > Funnel, quiz_started -> quiz_completed. The UI funnel counts unique persons and handles ordering/time windows. Knowing when SQL is the wrong tool is a PostHog skill.

## 3. Which questions are hardest?

```sql
SELECT
  properties.question_id AS question,
  count() AS attempts,
  round(100 * countIf(properties.correct = true) / count(), 1) AS pct_correct,
  round(avg(properties.time_taken_ms) / 1000, 1) AS avg_seconds
FROM events
WHERE event = 'question_answered'
GROUP BY question
ORDER BY pct_correct ASC
```

Notice: `properties.correct = true`, not `= 'true'`. Property types matter; we captured a boolean. If a query mysteriously returns nothing, a type mismatch in a property filter is suspect #1.

## 4. Does hint style change outcomes? (the experiment, by hand)

```sql
SELECT
  properties.hint_style_variant AS variant,
  countIf(properties.hint_used = true) AS answers_with_hint,
  round(100 * countIf(properties.correct = true) / count(), 1) AS pct_correct,
  count() AS total_answers
FROM events
WHERE event = 'question_answered'
GROUP BY variant
```

Notice: this is a peek at the experiment's raw material, but the experiment UI does the real work: exposure counting via $feature_flag_called, statistical significance, per-variant conversion to quiz_completed. Eyeballing percentages on tiny samples is how people ship the wrong variant; let the stats engine judge.

## 5. Who checked flags, and what did they get?

```sql
SELECT
  properties.$feature_flag AS flag,
  properties.$feature_flag_response AS response,
  count() AS calls,
  count(DISTINCT distinct_id) AS unique_ids
FROM events
WHERE event = '$feature_flag_called'
  AND timestamp >= now() - INTERVAL 7 DAY
GROUP BY flag, response
ORDER BY flag, calls DESC
```

Notice: these exposure events are what experiments consume. If hint-style-test ever "shows 0 exposures" while this query returns rows, you're looking at the forum's most recurring experiment mystery from the inside: the events exist but the experiment's exposure criteria aren't matching them.

## 6. THE identity lesson: watch yourself merge

```sql
SELECT
  distinct_id,
  if(person_id IS NULL OR toString(person_id) = '', '(no profile)', toString(person_id)) AS person,
  count() AS events,
  min(timestamp) AS first_seen
FROM events
WHERE timestamp >= now() - INTERVAL 7 DAY
GROUP BY distinct_id, person
ORDER BY first_seen
```

Notice: after playing anonymous-then-identified, you'll see TWO distinct_ids (a UUID and your name-slug) sharing ONE person_id. The UUID rows are your pre-identify events: never rewritten, just attributed to the merged person. This single result set explains half the identity confusion on the forum.

## 7. Unique users, done right (the accepted community answer)

```sql
SELECT count(DISTINCT coalesce(toString(person_id), distinct_id)) AS unique_users
FROM events
WHERE timestamp >= now() - INTERVAL 7 DAY
```

Notice: person_id when a profile exists, distinct_id as the anonymous fallback. This exact pattern is the accepted answer on a real forum thread (and quiz question #9).

## 8. ⚠️ THE WRONG QUERY (run it anyway)

```sql
-- WRONG on purpose. Do not trust this number.
SELECT count(DISTINCT distinct_id) AS "unique users?"
FROM events
WHERE timestamp >= now() - INTERVAL 7 DAY
```

Why it's wrong: every person who identified mid-session carries at least two distinct_ids (anonymous UUID + identified ID), and this counts them twice. Compare the result with query #7: the gap is exactly your merged users. On a real product with logins, this mistake inflates "unique users" by whatever fraction of your traffic signs in. It looks reasonable, it runs fine, and it's wrong: the most dangerous kind of query.

## 9. What did the AI explanations cost?

```sql
SELECT
  properties.question_id AS question,
  count() AS generations,
  sum(properties.$ai_input_tokens) AS input_tokens,
  sum(properties.$ai_output_tokens) AS output_tokens,
  round(sum(toFloat(properties.$ai_total_cost_usd)), 6) AS total_usd
FROM events
WHERE event = '$ai_generation'
GROUP BY question
ORDER BY total_usd DESC
```

Notice: cost per QUESTION, not per model. That's only possible because app/api/explain/route.ts stamped question_id onto the generation via posthogProperties. Instrument your dimensions and the analytics come free. Also remember quiz question #10: $ai_total_cost_usd came from PostHog's model-price matching (OpenRouter first), not from Anthropic's invoice.
