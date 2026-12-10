# Prompt 06 — Wire the Shift overview and Review notes screens to real Jira data (+ issue panel)

> Run `/clear` in Claude Code (opened in `~/Desktop/safeshift`), then paste this prompt.

---

Read `prompts/PROJECT_CONTEXT.md`, then in `forge-app/static/safeshift/src`: `App.tsx`, `api/hooks.ts`,
`store/flow.ts`, `lib/actions.ts`, `data/sample.ts`, and every component in `components/shell`,
`components/overview` and `components/notes` (TopBar, FlowBar, HeroCard, SafetyAlertCard, PatientList,
AgentSummaryCard, TasksDue, OverviewScreen, NoteCard, ReadinessChecklist, NotesScreen) plus `components/common/*`.

## Goal
Steps 1–2 of the nurse flow run on **live Jira data**: TopBar (ward switcher, me), HeroCard (countdown, readiness ring),
KPIs, patients ranked by risk with All/Watch/Mine filter, tasks due (complete with one click), and the Review notes
screen with every note from Jira — plus **Add note**. Same look, now real. Add a small **Jira issue panel** so a nurse
viewing a SafeShift note in Jira sees its bed/initials/flag and can jump to SafeShift.

## Context
- Prompt 05: `useShiftBundle(ward)` returns `{ header, patients, notes, tasks, kpis, me }`; mutations `useAddNote`,
  `useCompleteTask`; keys are Jira issue keys. Standalone mode uses `api/mock.ts`.
- Flags (`note.flag`) exist only on seeded notes for now; detection + reporting come in prompt 07, so the
  "Report in one tap" / "Not an incident" buttons can stay wired to the current local actions until then.
- `SafetyAlertCard` currently shows `liveAlert` from sample data; real alerts come from approved patterns (prompt 10).

## Steps
1. **Replace sample imports with hooks**, component by component (keep markup/classes identical):
   - `TopBar`: ward Select from `config.wards` (selected ward kept in `flow` state + `localStorage`), `me` from bundle,
     shift label/dates from `header`. The "sample data" tag becomes "Sample ward" only when `config.seededAt` is set.
   - `HeroCard`: `header.minutesLeft`, `handoverAt`, `readinessPct`, `notesReviewed/notesTotal`,
     `tasksDone/tasksTotal`; greeting uses `me.first`.
   - `OverviewScreen` KPIs from `bundle.kpis` (patients, to watch, possible incidents, tasks overdue).
   - `PatientList`: real patients; "Mine" = `patient.nurse === me.initials` (if none match, show the empty state
     "No patients assigned to you on this shift").
   - `TasksDue`: real tasks; the check button calls `useCompleteTask` (optimistic, Undo toast → `tasks.reopen`).
   - `AgentSummaryCard`: until the LLM arrives (prompt 08), generate the summary **deterministically** in
     `src/services/summary.ts` on the backend (e.g. "4 patients need watching. 2 notes look like incidents (1 fall,
     1 late insulin). 3 tasks are overdue.") and return it in the bundle as `summary`; label stays "Written by
     SafeShift agent" only when the LLM wrote it — otherwise "Summary from your notes".
   - `SafetyAlertCard`: show `bundle.alerts[0]` if present (empty array for now) else a calm empty state "No active
     safety alerts for Ward B nights".
   - `NotesScreen` / `NoteCard` / `ReadinessChecklist`: real notes; keep the `{phrase}` highlight rendering; staff
     avatars from a `staff` map returned in the bundle (initials → name/role/hue; seeded from the mockup's `nurses`).
2. **Add note** — a "New note" button on the notes screen opening a shadcn `Dialog` (Bed Select from patients, time
   defaults to the clock, Textarea). Uses `useAddNote`. Show the backend's friendly error inline if it rejects
   identifiers. Small helper text: "Beds and initials only — no names or dates of birth."
3. **Loading / empty / error states** for every card: use the existing shimmer effect (`styles/effects.css`) as
   skeletons; an error Card with the `hint` and a Retry button; empty states in Pulse style.
4. **Refresh:** a subtle refresh icon in TopBar + refetch every 60 s while the tab is visible.
5. **Issue panel** — manifest:
   ```yaml
   jira:issuePanel:
     - key: safeshift-issue-panel
       resource: main
       resolver:
         function: resolver
       title: SafeShift
       icon: resource:main;favicon.svg
   ```
   (Verify the icon syntax for Custom UI resources in the docs; fall back to an https icon URL if needed.)
   In `App.tsx`, `moduleKey === 'safeshift-issue-panel'` → `IssuePanel.tsx`: reads
   `context.extension.issue.key`, calls `issue.safeshift({ key })` (new resolver: returns the property + summary or
   `{ isSafeShift: false }`). Shows BedChip, SevBadge, flag pill, "Open in SafeShift" (`router.open` to the global
   page — get the URL pattern `/jira/apps/{appId}/{envId}` from the docs/context) — compact, Pulse styled, follows Jira
   theme. If not a SafeShift issue: one muted line "Not a SafeShift item."
6. Remove the `?debug=1` card from prompt 05. Deploy, then commit: `Step 06: overview + notes on live Jira data, issue panel`.

## Acceptance checks
- Overview in Jira shows the seeded ward from Jira (change a patient's property or a note text in Jira → refresh →
  SafeShift updates).
- Ward switcher to "Ward C" shows its empty/other state without errors.
- Completing a task in SafeShift transitions the Jira issue to Done (or marks it done) and the readiness ring moves;
  Undo reverts.
- Adding a note creates a Jira issue and it appears in Review notes immediately (optimistic) and after refresh.
- Throttle the network in devtools → skeletons appear; break a resolver (temporarily throw) → error card with Retry.
- Opening a seeded note in Jira → Apps → SafeShift panel shows bed, initials and flag.
- No sample data imports remain in overview/notes components (`grep -rn "data/sample" src/components/overview src/components/notes src/components/shell` → nothing).
- `pnpm build`, `pnpm typecheck`, `npm run typecheck`, `forge lint` pass.

## Don't
- Don't change layout, spacing, colours or copy beyond what's needed for real data and states.
- Don't fetch per-card; one bundle call per screen (plus mutations).
- Don't show staff full names for patients — patients are always bed + initials.
