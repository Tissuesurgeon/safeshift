# SafeShift architecture

SafeShift is a Forge app (Jira required, Confluence optional) with a Custom UI front end, a thin resolver layer, services that hold all the logic, and Rovo/MCP entry points that reuse the same services.

```
 Custom UI (React, Vite)            Rovo Chat / Automation          MCP clients (Claude Code, Cursor, Rovo Studio)
 jira:globalPage · adminPage ·      rovo:agent "SafeShift"          https://mcp.atlassian.com/forge/<APP_ID>
 issuePanel                          + 3 rovo:skill playbooks              │  (OAuth, admin-enabled tools)
        │ invoke()                          │                              │
        ▼                                   ▼                              ▼
   resolvers/*  ───────────────►   actions/* (9 action modules, snake_case; 5 exposed by rovo:mcp)
        │                                   │
        └──────────────►  services/*  ◄─────┘        consumers/jobWorker (queue safeshift-jobs, 600 s)
                          detect · incidents · handover · publish · patterns · patternReview ·
                          trends · trendMath · learning · ask · ward · notes · tasks · setup · seed
                                   │
         ┌──────────────┬──────────┴─────────┬───────────────┬──────────────┐
         ▼              ▼                    ▼               ▼              ▼
      Jira REST     JSM REST           Confluence v2     Forge KVS      Forge LLM (Claude)
   issues + the   incident requests   handover pages,    config, jobs,   detection, prefill,
   `safeshift`    (fallback: Jira     footer comments    patterns,       handover cards, pattern
   entity property  issue)            learning summary   handovers,      copy, learning, ask —
                                                         read receipts   always with a rules fallback
```

Triggers: `avi:jira:created/updated:issue` (ignoreSelf) re-checks new notes; `scheduledTrigger` (hourly) runs the pattern scan; every new incident queues a pattern scan 10 s later.

## Data model

Everything clinical is a Jira issue in the configured ward project (issue type Task) with labels for selection and one entity property, `safeshift`, for structure. **Patients are identified by bed number + initials only.**

| Kind | Labels | `safeshift` property (v: 1) |
|---|---|---|
| Patient | `safeshift`, `ss-patient`, `ward-b` | `kind`, `ward`, `bed`, `initials`, `age`, `risk`, `news2`, `why`, `tags`, `next`, `due`, `nurse` |
| Shift note | `safeshift`, `ss-note`, `ward-b`, `shift-night` | `kind`, `ward`, `shift`, `shiftDate`, `bed`, `initials`, `time`, `by`, `flag?` |
| Task | `safeshift`, `ss-task`, `ward-b`, `shift-night` | `kind`, `ward`, `shift`, `shiftDate`, `bed`, `due`, `nurse`, `taskState?` |
| Incident | `safeshift`, `ss-incident`, `ward-b`, `shift-night` (+ `ss-anonymous`) | `kind`, `ward`, `shift`, `shiftDate`, `bed`, `incident { type, harm, occurredAt, noteKey?, anonymous, patternId?, label }` |

- Sample data adds the `ss-sample` label and `sample: true`, so **Remove sample data** deletes exactly what the seeder made.
- `flag` on a note: `{ kind: fall|med|near, label, type, confidence, phrase, status: open|reported|dismissed, incidentKey?, source: rules|llm }`. The phrase is always a verbatim substring of the note.
- `incident.occurredAt` drives every chart (Jira `created` can't be back-dated for history).
- The property is indexed (`jira:entityProperty`, aliases `ssKind`, `ssWard`, `ssShift`, …) for JQL users; the app itself selects by labels (indexed instantly) and filters properties in memory.
- JSM requests get the same labels + property (set as app) so trends and patterns see them.

### Forge KVS keys

| Key | Value |
|---|---|
| `config` | `AppConfig`: project, wards, Confluence space + parent page, JSM desk + request type, incident mode, safety leads, clock (demo/live), timezone, staff, `seededAt`, `siteUrl` |
| `job:<id>` | Async job progress (`steps`, `progress`, `result`) polled by the UI |
| `pattern:<type>:<wards>:<shift>` | `Pattern` incl. review state, counts, bars, `inputHash` (LLM cost guard), approval + expiry |
| `handover:<ward>:<date>:draft` / `handover:<ward>:<date>` | Latest draft / published record (page id, url, version, draft) |
| `read:<ward>:<date>:<accountId>` | Read receipt |
| `feedback:<noteKey>` | "Not an incident" feedback on a flag (kind, source, confidence) |
| `llm:health`, `lock:<name>`, `cache:<name>` | LLM back-off, scan lock, short-lived caches (lead dashboard 2 min, learning summary 6 h) |

### Demo clock

Demo mode pins "now" to 06:18 on the morning after the seeded night shift (`config.clock.anchor`), so judges who open the app days later see the same ward, countdown and 14-day pattern windows. Live mode uses real time in the site timezone (night 19:00–07:00, dated by its start).

## Human in the loop

- Detection only **flags**; a nurse sends or dismisses each flag.
- Incidents are created only when the nurse presses **Send** (or confirms `create_incident` with `confirmed: true`).
- The handover job only **drafts**; publishing is the nurse's click, as the nurse (`asUser`).
- Patterns go into handovers only after a **safety lead** approves them (checked server-side). No action or tool can approve.

## Permissions

`asUser()` for every user action (notes, incidents, publish, ack, actions/MCP tools). `asApp()` only for the seeder, triggers, the async jobs and for anonymous incidents (the reporter's accountId is never stored or logged). No external egress. Logs carry keys and counts, never note text.

## MCP

```
MCP client ──OAuth──► mcp.atlassian.com/forge/<APP_ID> ──► rovo:mcp "SafeShift MCP"
                                                               │ tools = action keys
                                                               ▼
              get_ward_safety_trends · get_handover · create_incident · get_shift_notes · list_safety_patterns
                                                               │ (asUser: the signed-in user's permissions)
                                                               ▼
                                                     services/* ──► Jira · JSM · Confluence · KVS
```

- Tools are the same action handlers the Rovo agent uses; results are `{ summary, data, links }` or `{ error: { code, message, hint?, validValues? } }`.
- `create_incident` is two-step for clients without a confirmation UI: no `confirmed` → preview only; `confirmed: true` → creates exactly one request (idempotent per note).
- `app.rovo` (tag `safeshft`) names the app for discovery; an admin must enable the tools per site.
- The open-source skill in `forge-app/mcp-skill/safeshift/` teaches third-party agents these workflows and safety rules.

## Scopes (and why)

| Scope | Why |
|---|---|
| `storage:app` | Forge KVS: config, jobs, patterns, handovers, read receipts, caches |
| `read:jira-work` | Search SafeShift issues (JQL), read issues/properties, projects, transitions, my permissions |
| `write:jira-work` | Create notes/tasks/incidents (bulk for the seeder), set the `safeshift` property, labels, transitions, links, delete sample data |
| `read:jira-user` | `/myself`: the nurse's display name (shown as "First L."), timezone and accountId for receipts and safety-lead checks |
| `read:servicedesk-request` | List service desks, request types and their required fields in setup |
| `write:servicedesk-request` | Create the JSM incident request |
| `read:space:confluence` | List spaces in setup |
| `read:page:confluence` | Find the "SafeShift handovers" parent and an existing handover page to update |
| `write:page:confluence` | Create/update handover pages and the learning summary page |
| `write:comment:confluence` | "Read by … via SafeShift" footer comment on the handover page |

No egress (`external.fetch`) is declared; the LLM runs on Forge LLM (`llm` module).
