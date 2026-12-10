# Prompt 04 — Jira data model, one-click sample-data seeder, and the setup screen

> Run `/clear` in Claude Code (opened in `~/Desktop/safeshift`), then paste this prompt.

---

Read `prompts/PROJECT_CONTEXT.md`, then `forge-app/manifest.yml`, `forge-app/static/safeshift/src/data/types.ts` and
`src/data/sample.ts` (the sample ward we will turn into real Jira data). Use the Forge MCP docs for exact REST paths and
scopes; let `forge lint` tell you about missing scopes.

## Goal
1. A clear **data model**: Jira issues + an indexed **issue entity property** `safeshift` (no admin-only custom field
   setup needed, so it works on any judge's site), plus app config in **KVS**.
2. A **setup screen** (admin page, and also shown inside the main page on first run for site admins) where a judge
   picks a Jira project, a Confluence space, an optional JSM service desk + request type, and clicks
   **Load sample ward** to create a realistic night shift + 8 weeks of incident history in one click.
3. **Remove sample data** button that cleans it all up.

## Context
- Pulse UI runs in Jira (prompt 03) on sample data; `App.tsx` switches on `context.moduleKey` (`safeshift-admin` →
  `AdminScreen` placeholder).
- Backend: `src/index.ts`, `src/resolvers/index.ts` (`ping`). Scopes: `storage:app` only.

## Data model (write this into `docs/ARCHITECTURE.md` too)
**Why entity properties instead of custom fields:** creating custom fields and adding them to screens needs Jira admin
configuration that differs per site; an issue entity property is written with normal `write:jira-work`, travels with
the issue, and `jira:entityProperty` makes it searchable in JQL. Labels make items visible in plain Jira too.

- Every SafeShift item is a Jira issue of type **Task** (use the project's standard task type id; detect it from
  `GET /rest/api/3/project/{key}` → `issueTypes`, preferring "Task", else the first non-subtask type).
- Labels: `safeshift`, `ss-sample` (seeded only), one of `ss-patient | ss-note | ss-task | ss-incident`,
  `ward-a|ward-b|ward-c|ward-d|step-down`, `shift-day|shift-night`.
- Entity property key **`safeshift`** — shared TS type in `src/shared/types.ts` (and mirrored in the UI):
  ```ts
  type Kind = 'patient' | 'note' | 'task' | 'incident' | 'handover';
  interface SsProps {
    v: 1; kind: Kind; ward: string; shift: 'day' | 'night'; shiftDate: string; // YYYY-MM-DD (the date the shift started)
    bed?: string; initials?: string;                // patient-facing items: bed + initials ONLY
    // patient
    age?: number; risk?: 'critical'|'high'|'medium'|'low'; score?: number; news2?: number; why?: string; tags?: string[];
    next?: string; due?: string; nurse?: string;    // nurse = staff initials (staff, not patients)
    // note
    time?: string; by?: string;                     // "02:14", staff initials
    flag?: { kind: 'fall'|'med'|'near'; label: string; type: string; confidence: number; phrase: string;
             status: 'open'|'reported'|'dismissed'; incidentKey?: string; source: 'rules'|'llm' };
    // task
    taskState?: 'due'|'overdue'|'next'|'done';
    // incident
    incident?: { type: 'fall'|'med'|'near'|'pressure'|'other'; harm: 'none'|'low'|'moderate'|'severe'; noteKey?: string;
                 occurredAt: string; anonymous: boolean; patternId?: string };
  }
  ```
  `occurredAt` (ISO) drives all charts — Jira's `created` can't be back-dated, so history uses this field.
- Add `jira:entityProperty` to the manifest:
  ```yaml
  jira:entityProperty:
    - key: safeshift-props
      entityType: issue
      propertyKey: safeshift
      values:
        - { path: kind, type: string, searchAlias: ssKind }
        - { path: ward, type: string, searchAlias: ssWard }
        - { path: shift, type: string, searchAlias: ssShift }
        - { path: shiftDate, type: date, searchAlias: ssShiftDate }
        - { path: bed, type: string, searchAlias: ssBed }
        - { path: risk, type: string, searchAlias: ssRisk }
        - { path: flag.status, type: string, searchAlias: ssFlagStatus }
        - { path: flag.kind, type: string, searchAlias: ssFlagKind }
        - { path: incident.type, type: string, searchAlias: ssIncidentType }
        - { path: incident.occurredAt, type: date, searchAlias: ssOccurredAt }
  ```
  (Confirm the YAML shape with the Forge docs; use block style if flow style fails lint.)
- **KVS keys** (`src/lib/kvs.ts` typed helpers over `@forge/kvs`):
  - `config` → `{ projectKey, projectId, taskTypeId, wards: {id,name,type}[], defaultWard: 'Ward B',
    confluence?: { spaceId, spaceKey }, jsm?: { serviceDeskId, requestTypeId, projectKey }, incidentMode: 'jsm'|'jira',
    safetyLeads: string[] /* accountIds */, clock: { mode: 'demo', now: '06:18', handoverAt: '07:00', shiftDate: string /* pinned at seed time */, anchor: string /* ISO 'now' at seed */ } | { mode: 'live', handoverAt: '07:00' },
    seededAt?: string }`
  - `job:<id>` → `{ id, type, status: 'queued'|'running'|'done'|'error', progress: number, steps: {label, state}[], result?, error? }`
  - later prompts add `pattern:*`, `handover:*`, `read:*`.

## Steps
1. **Shared libs** in `forge-app/src/lib/`:
   - `jira.ts`: small typed wrappers using `api.asUser()` / `api.asApp()` + `route` from `@forge/api`:
     `searchJql(jql, fields, {asApp?})` (use the current JQL search endpoint `/rest/api/3/search/jql` with
     `nextPageToken` pagination — check docs), `getProperty`, `setProperty`, `bulkCreate(issues)` (POST
     `/rest/api/3/issue/bulk`, ≤ 50 per call, each issue may include `properties: [{ key: 'safeshift', value }]`),
     `listProjects()`, `getProject(key)`, `myPermissions(['ADMINISTER'])`, `deleteIssue`.
   - `confluence.ts`: `listSpaces()` via `/wiki/api/v2/spaces` (return `[]` + `connected:false` if Confluence isn't
     connected — catch 401/403/404).
   - `jsm.ts`: `listServiceDesks()` (`/rest/servicedeskapi/servicedesk`), `listRequestTypes(serviceDeskId)`;
     return `connected:false` gracefully if JSM isn't licensed.
   - `errors.ts`: `class AppError { code, message, hint }` + `toUserError()` so resolvers return friendly errors.
   - `config.ts`: `getConfig()`, `saveConfig()`, `requireConfig()` (throws `AppError('NOT_CONFIGURED')`).
2. **Async job queue** (reused by the seeder now and the handover later): `npm i @forge/events`. Manifest:
   ```yaml
   consumer:
     - key: jobs-consumer
       queue: safeshift-jobs
       function: job-worker
   function:
     - key: job-worker
       handler: index.jobWorker
       timeoutSeconds: 600
   ```
   (Check the exact `consumer` module shape in the docs.) `src/consumers/jobWorker.ts` switches on
   `event.body.type` (`'seed' | 'unseed'` now). Progress is written to `job:<id>` in KVS after every batch.
3. **Seeder** `src/services/seed.ts`. Build the dataset from the mockup's `sample.ts` (copy the arrays into
   `src/services/seedData.ts` — beds + initials only):
   - 8 **patients** (Ward B, `kind: 'patient'`), summary `Bed 07 · M.A. · Falls risk`.
   - 16 **night-shift notes** for Ward B (`kind: 'note'`), summary `02:14 · Bed 07 · EA`, description = note text
     (strip the `{curly}` markers; keep the phrase for detection tests). Include the mockup's fall, late-insulin and
     near-miss notes plus ordinary notes.
   - 11 **tasks** with due times (some overdue relative to the demo clock).
   - **~45 historical incidents** over the last 8 weeks across Ward A–D + Step-down, day/night, mixed types and harm,
     (types fall, med, near, pressure; realistic times of day so the heat grid's 4-hour blocks look real) with two deliberate patterns: **Ward B night falls (4 in the last 14 days, 5 in 30 days)** and **Ward C late
     insulin doses (3 in 14 days)**. `occurredAt` set in the past; summaries like `Fall · Ward B · night`.
   - Everything gets labels `safeshift ss-sample …`, the `safeshift` property, and `shiftDate` = last night's date in
     the site timezone. **Pin the demo date:** save that date as `config.clock.shiftDate` and the seed time as
     `config.clock.anchor`. In demo mode every service uses them as "today" and "now" (current shift, 14/30-day pattern
     windows, trend ranges), so a judge who opens the app days after seeding still sees the same ward and patterns.
     Live mode uses the real date.
   - **Seed ↔ pattern contract:** keep the history so that the prompt-10 rule (`c14 ≥ 3 && c14 ≥ 2×max(baseline14, 0.5)`)
     finds exactly two patterns. That means Ward B night falls (c14 = 4) and Ward C late insulin (c14 = 3), with at most
     one comparable incident per 14 days in the 6 weeks before. No other (type, ward, shift) group may cross the
     threshold. Prompt 10 adds a test that runs `scanPatterns` on `seedData.ts` and asserts this. Use `bulkCreate` (as app inside the job), 50 per call, then report progress.
   - `unseed`: JQL `labels = ss-sample AND project = <key>` → delete in batches (also delete any JSM requests the app
     created that carry `ss-sample`).
4. **Resolvers** `src/resolvers/setup.ts` (register in `resolvers/index.ts`):
   `setup.status` → `{ configured, isAdmin, products: { jira: true, confluence: bool, jsm: bool }, config }`;
   `setup.options` → projects, spaces, service desks; `setup.requestTypes({serviceDeskId})`;
   `setup.save(config)` (admin only — verify `ADMINISTER` permission server-side via `myPermissions`, never trust the UI);
   `setup.seed()` / `setup.unseed()` → push a job, return `{ jobId }`; `jobs.get({ id })`.
5. **Setup UI** `static/safeshift/src/components/admin/AdminScreen.tsx` in Pulse style (Card, Select, Button, Switch,
   Progress, Badge, Sonner). Sections:
   1. **Status checklist**: Jira ✓, Confluence ✓/✗ (with "connect Confluence in admin.atlassian.com → Connected apps"
      hint), JSM ✓/✗, Rovo (`rovo.isEnabled()` from `@forge/bridge`) ✓/✗.
   2. **Ward project** (Select of projects). If none suitable: inline help "Create a Jira project named *SafeShift
      Ward*, any template, then refresh".
   3. **Handover space** (Confluence space Select).
   4. **Incidents**: JSM service desk + request type Selects, or switch "Log incidents as Jira issues instead".
   5. **Safety leads**: "Make me a safety lead" button (adds current accountId) + list.
   6. **Demo clock**: Demo (fixed "06:18", handover 07:00 — default, so videos always look like end of night shift) or Live.
   7. **Sample data**: big **Load sample ward** button (mint), Progress bar from polling `jobs.get` every 1 s with the
      step labels, then a success toast "Ward B is ready — 8 patients, 16 notes, 11 tasks, 45 past incidents";
      **Remove sample data** (danger, confirm Dialog).
   Add `src/api/client.ts` with a typed `call<T>(name, payload)` wrapper around `invoke` (standalone mode → returns
   mock data from `src/api/mock.ts`, built from `sample.ts`).
6. **First-run in the main page:** in `App.tsx`, if `setup.status.configured === false` → if `isAdmin` show the same
   `AdminScreen` with a heading "Set up SafeShift (2 minutes)"; otherwise show a Pulse empty state "Ask your Jira admin
   to open Jira settings → Apps → SafeShift setup".
7. **Scopes:** add only what the calls need — expect `read:jira-work`, `write:jira-work`, `read:jira-user`, Confluence
   space read (granular `read:space:confluence`), JSM `read:servicedesk-request`. Run `forge lint`; it lists missing
   scopes. Then `forge deploy` and `forge install --upgrade` (scope change).
8. Commit: `Step 04: data model, setup screen, sample-data seeder`.

## Acceptance checks
- Admin page shows the status checklist with correct ✓/✗ for my demo site.
- After choosing project + space (+ JSM desk/request type) and clicking **Load sample ward**: the progress bar moves
  and finishes in < 2 minutes; Jira search `labels = ss-sample` returns ~80 issues.
- JQL `ssKind = "note" AND ssWard = "Ward B" AND ssShift = "night"` returns the 16 notes (index may take a minute).
- JQL `ssKind = "incident" AND ssWard = "Ward B" AND ssIncidentType = "fall"` returns ≥ 5.
- Opening one note in Jira shows labels; `GET /rest/api/3/issue/<key>/properties/safeshift` shows the property.
- **Remove sample data** deletes them; seeding again works (idempotent).
- Change the system date forward 3 days (or fake `Date.now` in a test) → in demo mode the overview still shows the seeded shift.
- A non-admin user cannot save config or seed (server-side check returns a friendly error).
- `forge lint`, `npm run typecheck`, `pnpm build` pass.

## Don't
- No real patient data: beds + initials only; staff are initials + first name + last initial.
- Don't create projects, custom fields or issue types automatically (needs admin scopes and breaks on judge sites).
- Don't trust `isAdmin` from the client. Don't log full issue payloads (log keys/counts only).
- Don't block a resolver for > 25 s — long work goes through the job queue.
