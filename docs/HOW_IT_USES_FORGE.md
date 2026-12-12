# How SafeShift uses Forge

SafeShift is built entirely on Atlassian Forge. All code and data stay on Atlassian infrastructure. The app declares no egress (`external.fetch`), and the AI runs on Forge LLM. Every AI step has a rules-and-templates fallback, so the app still works when the LLM is unavailable.

## Forge modules (from `forge-app/manifest.yml`)

| Module | Count | What it does in SafeShift |
|---|---|---|
| `jira:globalPage` | 1 | **SafeShift**: the ward app (overview, notes review, one-tap incident, handover, safety lead dashboard). Custom UI (React + Vite). |
| `jira:adminPage` | 1 | **SafeShift setup**: products check, ward project, Confluence space, incident mode (JSM or Jira), safety leads, demo clock, load/remove sample ward. |
| `jira:issuePanel` | 1 | SafeShift panel on shift-note issues: shows the flag and lets a nurse report it in one tap. |
| `jira:entityProperty` | 1 | Indexes the `safeshift` issue property (aliases such as `ssKind`, `ssWard`, `ssShift`) so it can be used in JQL. |
| `trigger` | 1 | `avi:jira:created:issue` / `avi:jira:updated:issue` (ignoreSelf): re-checks a new or edited shift note for possible incidents. |
| `scheduledTrigger` | 1 | Hourly safety-pattern scan. |
| `consumer` | 1 | Async Events queue `safeshift-jobs` (600 s): sample-ward seeding, handover drafting, pattern scans. |
| `llm` | 1 | Forge LLM (Claude): incident detection, report prefill, handover cards, pattern copy, learning summary. |
| `rovo:agent` | 1 | **SafeShift** agent with 4 conversation starters. |
| `action` | 9 | get shift notes, review notes for incidents, patient summary, create incident, draft handover, publish handover, get handover, ward safety trends, list safety patterns. |
| `rovo:skill` | 3 | Playbooks: `shift-handover`, `incident-triage`, `safety-patterns`. |
| `rovo:mcp` | 1 | **SafeShift MCP**: 5 of the actions exposed as MCP tools at `https://mcp.atlassian.com/forge/<APP_ID>` for Claude Code, Cursor or Rovo Studio. |

## Forge and Atlassian APIs

- **`@forge/api`**: Jira REST (issues, labels, entity properties, JQL search, transitions, links), Jira Service Management REST (service desks, request types, incident requests), Confluence REST v2 (handover pages, learning summary page, "read by" footer comments). User actions run `asUser()`; only the seeder, triggers, async jobs and anonymous incidents run `asApp()`.
- **`@forge/bridge`**: Custom UI calls resolvers with `invoke()`, and uses router and context in the UI.
- **`@forge/resolver`**: thin resolvers over `src/services`.
- **`@forge/kvs`**: app config, job progress, safety patterns, handover drafts and records, read receipts, feedback, caches.
- **`@forge/events`**: async job queue for long tasks (seeding, drafting, scans).
- **`@forge/llm`**: Claude on Forge LLM, with a cost guard (input hash) and back-off. If the LLM fails, rules and templates take over and the UI says so.

## Design choices that rely on Forge

- **One logic layer, three front doors.** The Custom UI resolvers, the Rovo actions and the MCP tools all call the same `src/services`.
- **Human in the loop.** Detection only flags. Incidents are created only when a nurse presses **Send** (or an MCP client confirms with `confirmed: true`). Publishing is the nurse's own click (`asUser`). Patterns go into handovers only after a safety lead approves them, and that check runs on the server.
- **Minimal scopes.** 10 scopes, each explained in `docs/ARCHITECTURE.md`.
- **Privacy.** Sample data only: bed number and initials. Logs carry issue keys and counts, never note text. No egress.
