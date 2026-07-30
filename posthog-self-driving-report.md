# PostHog Self-driving Setup Report

**Project:** HogPrep (id: 506663)
**Date:** 2026-07-20
**Inbox:** https://us.posthog.com/project/506663/inbox

## Summary

PostHog Self-driving is now configured for HogPrep. Session replay, error tracking, support, and GitHub Issues signal sources are enabled and wired to the inbox. The scout troop is running with three active scouts (general, ai-observability, feature-flags), matched to this project's core surfaces. Findings will start appearing in the Self-driving inbox within ~30 minutes.

---

## AI Data Processing

**Status:** Approved. Organization-level AI data processing approval was confirmed before this run started.

---

## GitHub

**Status:** Connected during this run.

- Integration: `brittanyjoiner15` (id: 188159, kind: github)
- Connected: 2026-07-20

---

## Products Enabled

| Product | Status | Notes |
|---|---|---|
| Session Replay | Already enabled | `session_recording_opt_in: true`. `posthog.init` has no `disable_session_recording` override — server setting takes full effect. |
| Error Tracking | Not confirmed enabled | `autocapture_exceptions_opt_in: null`. The `products-enable` tool is unavailable in this MCP version. Enable manually from PostHog project settings. No issues found in the project at setup time (may simply mean no errors have occurred yet). |
| Support (Conversations) | Not enabled | `conversations_enabled: null`. Must be enabled manually from PostHog project settings. Tickets will only arrive once an inbound channel (email / inbox / Slack) is also connected — see Follow-ups. |

---

## Signal Sources

| source_product | source_type | Action | Notes |
|---|---|---|---|
| `signals_scout` | `cross_source_issue` | On by default | Scout gate is enabled by default — no config row needed. |
| `error_tracking` | `issue_created` | Enabled | id: 019f8177-6559-7e34-a124-fcccc1b43dc7 |
| `error_tracking` | `issue_reopened` | Enabled | id: 019f8177-68f8-71bb-aa2a-7849f26aef3b |
| `error_tracking` | `issue_spiking` | Enabled | id: 019f8177-6c14-70bf-98a0-2a0a7e1f6182 |
| `session_replay` | `session_analysis_cluster` | Enabled | id: 019f8177-79d3-7394-8963-13f349bb6ce1, sample rate: 10% (server default) |
| `conversations` | `ticket` | Enabled | id: 019f8177-7c81-7063-8cc8-a5fe05d270ff. Dormant until an inbound support channel is connected and Error Tracking / Conversations products are enabled. |
| `github` | `issue` | Enabled | id: 019f8180-a688-75d8-84ec-713863189e18 |
| `llm_analytics` | — | Skipped | Internal-only, not a user-facing responder. |
| `logs` | — | Skipped | Not a v1 responder. |

---

## Connected Tools

| Tool | Status | Notes |
|---|---|---|
| GitHub Issues | Connected by this setup | Warehouse source id: `019f8180-8e4e-0000-390f-a2a7043ad712`. Repo: `brittanyjoiner15/hogprep`. First sync started automatically. Only the `issues` table is syncing; additional tables (PRs, comments) can be enabled in the Data Management UI. |
| Linear | Not used | Not picked. |
| Zendesk | Not used | Not picked. |
| pganalyze | Not used | Not picked. |
| Jira | Not used | Not picked. |

---

## Scout Troop

**3 active / 23 disabled**

### Enabled

| Scout | Reason |
|---|---|
| `signals-scout-general` | Always on — watches cross-product correlations and surfaces no specialist covers. |
| `signals-scout-ai-observability` | LLM analytics is a core HogPrep feature: `@posthog/ai` wraps every Anthropic call to emit `$ai_generation` events. Watches cost, latency, error, and volume regressions. |
| `signals-scout-feature-flags` | Feature flags are actively used in code: `strict-grading-enabled` gates explanation text server-side; `hint-button-enabled` and `hint-style-test` (experiment) control hint rendering client-side. |

### Disabled

| Scout | Reason |
|---|---|
| `signals-scout-error-tracking` | Covered by the native `error_tracking` signal source (issue_created / issue_reopened / issue_spiking). |
| `signals-scout-session-replay` | Covered by the native `session_replay` signal source (session_analysis_cluster). |
| `signals-scout-surveys` | Surveys confirmed in use (one survey exists), but ai-observability and feature-flags ranked higher for this project's core surfaces. Enable in PostHog if surveys become a primary focus. |
| `signals-scout-experiments` | Experiment (`hint-style-test`) exists but feature-flags scout already covers flag/experiment evaluation health. Enable if experiments become a primary focus. |
| `signals-scout-product-analytics` | Not among the top-used surfaces — LLM analytics and feature flags rank higher. |
| `signals-scout-web-analytics` | Not a primary surface for this tutorial app. |
| `signals-scout-anomaly-detection` | Not enabled on this setup. |
| `signals-scout-apm` | No distributed tracing configured. |
| `signals-scout-csp-violations` | No CSP reporting configured. |
| `signals-scout-customer-analytics` | No group/accounts analytics in use. |
| `signals-scout-data-pipelines` | No CDP destinations or batch exports configured. |
| `signals-scout-data-warehouse` | GitHub Issues source was just connected; not a primary warehouse project. |
| `signals-scout-health-checks` | Disabled to keep troop small. |
| `signals-scout-inbox-validation` | No shipped fixes to validate yet on a fresh setup. |
| `signals-scout-ingestion-warnings` | Disabled to keep troop small. |
| `signals-scout-insight-alerts` | Disabled to keep troop small. |
| `signals-scout-logs` | PostHog logs product not in use. |
| `signals-scout-mcp-tool-calls` | Disabled to keep troop small. |
| `signals-scout-observability-gaps` | Disabled to keep troop small. |
| `signals-scout-replay-vision` | No Replay Vision scanners configured. |
| `signals-scout-revenue-analytics` | No payment SDK or revenue data in this project. |
| `signals-scout-skills-store` | Disabled to keep troop small. |
| `signals-scout-web-vitals` | Disabled to keep troop small. |

---

## Custom Scouts

**Gap analysis performed. One candidate proposed, declined.**

### Surfaces considered

| Surface | Verdict | Filter that decided it |
|---|---|---|
| Quiz completion funnel (`question_answered` volume + correct-rate by category) | Proposed, declined by user | Genuine gap: no built-in scout watches quiz engagement drops or the divergence between client `question_answered` and server `question_graded` events (grade route errors are silently swallowed in `.catch()`, so they never reach error tracking). Would have watched weekly volume, correct-rate shifts by quiz category, and client-vs-server event count divergence. |
| Identify gate health | Ruled out | Subsumed into quiz funnel surface; `general` scout sweeps cross-product pageview correlations. |
| LLM explanation health | Ruled out | Already covered by enabled `signals-scout-ai-observability`. |
| Hint experiment health | Ruled out | Already covered by enabled `signals-scout-feature-flags`. |
| Grading API exception health | Ruled out | Covered by native `error_tracking` signal source (for caught exceptions). Silent failures were part of the quiz-health proposal above. |

**Noise escape hatch:** If any enabled scout turns out noisy, set `emit: false` on its config in PostHog to switch it to dry-run — it keeps running and logging but files nothing to the inbox until you re-enable emitting.

---

## Follow-ups

- [ ] **Enable Error Tracking product** — `autocapture_exceptions_opt_in` is null. Go to PostHog project settings and turn on Error Tracking so the `error_tracking` signal sources have data to read. The `products-enable` MCP tool was unavailable during this setup run.
- [ ] **Enable Support (Conversations) product** — `conversations_enabled` is null. Turn on Conversations in PostHog project settings, then connect an inbound channel (email / inbox / Slack) so the `conversations/ticket` signal source can receive tickets.
- [ ] **Connect a support channel** — Once Conversations is enabled, connect at least one inbound channel in PostHog so tickets start arriving. The `conversations/ticket` responder is already wired and will activate automatically once a channel exists.
- [ ] **Enable more GitHub tables (optional)** — The GitHub Issues warehouse source syncs only the `issues` table. Additional tables (pull requests, comments, etc.) can be enabled in PostHog > Data Management > Sources > brittanyjoiner15/hogprep.
- [ ] **Enable `signals-scout-surveys` (optional)** — If PostHog surveys become a primary focus, enable this scout in PostHog > Self-driving > Scouts.
- [ ] **Revisit quiz-health custom scout** — A `signals-scout-quiz-health` scout was proposed and declined. It would watch `question_answered` volume trends, correct-rate shifts by quiz category, and the divergence between client and server events (silent grade API failures). Re-run setup or create the scout manually if this coverage becomes valuable.

---

## What Happens Next

The scout coordinator picks up the fresh configs within ~30 minutes. Scouts run on a 24-hour cycle; the first scans will fire on the next coordinator tick. Findings are clustered into reports in your inbox at https://us.posthog.com/project/506663/inbox. Immediately actionable reports can spin up coding tasks directly from the inbox.
