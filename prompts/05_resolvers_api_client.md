# Prompt 05 — Backend services + resolvers for notes, tasks and patients, and a typed UI API client

> Run `/clear` in Claude Code (opened in `~/Desktop/safeshift`), then paste this prompt.

---

Read `prompts/PROJECT_CONTEXT.md`, `docs/ARCHITECTURE.md`, `forge-app/src/shared/types.ts`, `forge-app/src/lib/*`,
`forge-app/src/resolvers/*`, and in the UI `static/safeshift/src/data/types.ts`, `src/data/sample.ts`,
`src/store/flow.ts`, `src/lib/actions.ts`, `src/api/client.ts`.

## Goal
A clean backend layer (`src/services/ward.ts`, `notes.ts`, `tasks.ts`) that reads and writes **real Jira issues** and
returns DTOs in exactly the shapes the UI already uses (`Patient`, `ShiftNote`, `Task`, KPIs, shift header) — plus
resolvers and a typed, cached UI client (TanStack Query). No screen rewiring yet beyond a smoke test (that's prompt 06).

## Context
- Prompt 04 created the data model (Task issues + `safeshift` entity property indexed as `ssKind`, `ssWard`, `ssShift`,
  `ssShiftDate`, …), KVS `config` (project, wards, clock, JSM/Confluence), the seeder, and `src/api/client.ts` +
  `src/api/mock.ts` (standalone mode).
- UI types today use numeric note ids (`ShiftNote.id: number`, `flow.reported: number[]`). We switch to **issue keys**
  (`string`, e.g. `WARD-12`) everywhere.

## Steps
1. **Shared DTOs** in `forge-app/src/shared/types.ts`, and copy the same file to
   `static/safeshift/src/shared/types.ts` (add an npm script `sync:types` in forge-app that copies it, and a comment at
   the top "generated — edit forge-app/src/shared/types.ts"). DTOs:
   ```ts
   ShiftHeader { ward; wardType; shift: 'Night shift'|'Day shift'; dates; now; handoverAt; minutesLeft; totalPatients;
                 watchCount; notesTotal; notesReviewed; tasksDone; tasksTotal; readinessPct; flagsLeft }
   PatientDTO  = UI Patient + { key: string }
   NoteDTO     = UI ShiftNote but { key: string; id → removed; text has {phrase} markers re-inserted from flag.phrase }
   TaskDTO     = UI Task + { key: string; done: boolean }
   ShiftBundle { header; patients; notes; tasks; kpis; me: { accountId; name; first; initials } }
   ```
2. **Services** (pure functions taking `{ asUser: boolean }` and the config):
   - `ward.getShiftBundle({ ward, shiftDate? })` → one JQL per kind (or one JQL with `ssKind in (patient,note,task)`)
     for the current shift (`ssWard = "<ward>" AND ssShiftDate = "<date>"` / patients by ward), map to DTOs, sort
     patients by `score` desc, notes by time, tasks by due. Compute header numbers: readiness =
     round(100 × (reviewed notes + done tasks) / (total notes + total tasks)); `flagsLeft` = notes whose
     `flag.status === 'open'`; `minutesLeft` from the clock in config (demo clock uses `now`, live uses site time —
     get the site timezone from `/rest/api/3/myself` `timeZone` or the context).
   - `notes.add({ ward, bed, initials, text, time? })` → creates a Task issue (asUser) with labels + property; returns
     NoteDTO. Validate: bed `^[0-9A-Z]{1,4}$`, initials `^([A-Z]\.){1,3}$`; reject text that looks like a name/DOB/NHS
     or hospital number (simple regexes for dates like `12/03/1950`, 10-digit numbers, "Mr/Mrs/Ms + Capitalised
     word") with a friendly error "SafeShift uses bed + initials only".
   - `notes.update({ key, text })`, `tasks.complete({ key })` (find a transition to a Done-category status via
     `/rest/api/3/issue/{key}/transitions`, fall back to only setting `taskState: 'done'` in the property),
     `tasks.reopen`.
   - `me()` → `/rest/api/3/myself` → name, initials (staff).
   Keep JQL safe: build it with a helper that quotes/escapes values; never interpolate raw user input.
3. **Resolvers** `src/resolvers/ward.ts`: `ward.bundle`, `notes.add`, `notes.update`, `tasks.complete`,
   `tasks.reopen`. Every resolver: `try { … } catch (e) { return toUserError(e) }` returning
   `{ ok: true, data } | { ok: false, error: { code, message, hint } }`.
4. **UI client** `static/safeshift/src/api/`:
   - `client.ts`: `call<T>(name, payload)` → unwraps `{ok,data}` or throws `ApiError` (with `hint`). Retries once on
     429 using the `rateLimitProperties` option of `invoke` (see Forge invocation-limits docs).
   - `hooks.ts` with TanStack Query: `useShiftBundle(ward)`, `useAddNote()`, `useCompleteTask()` (optimistic
     updates + rollback + Sonner toast on error), `useMe()`. Wrap `App` in `QueryClientProvider`
     (`staleTime: 15_000`, `refetchOnWindowFocus: true`).
   - `mock.ts`: standalone mode returns data shaped exactly like the real DTOs (convert `sample.ts`; keys `WARD-1…`).
5. **Store migration:** in `src/store/flow.ts` change `reported`, `dismissed`, `sheetNoteId` to string keys; keep the
   deep links working (`?sheet=WARD-3`, `?reported=WARD-1,WARD-2`). Update `lib/actions.ts` signatures accordingly
   (they'll call the API in later prompts). Fix all TypeScript errors this causes.
6. **Smoke test:** a temporary dev-only "Data check" Card on the overview (behind `?debug=1`) that shows counts from
   `useShiftBundle` so I can see real data arriving. Remove it in prompt 06.
7. **Unit tests** for the pure mapping functions with Vitest in forge-app (`npm i -D vitest`, script `test`):
   property → DTO mapping, readiness maths, identifier-rejection regexes.
8. Deploy (`npm run deploy`), commit: `Step 05: services, resolvers, typed API client`.

## Acceptance checks
- `#overview?debug=1` in Jira shows: 8 patients, 16 notes, 11 tasks, readiness %, and my name — from Jira.
- `forge logs` shows no errors for `ward.bundle`; the call returns in < 3 s.
- Adding a note via the browser console helper (or a temporary button) creates a Jira issue with labels and the
  `safeshift` property; a note containing "Mrs Mensah DOB 12/03/1950" is rejected with the friendly message.
- `npm test`, `npm run typecheck`, `pnpm typecheck`, `pnpm build`, `forge lint` all pass.
- Standalone `pnpm dev` still works with mock data.

## Don't
- Don't put Jira calls in React components — only through `src/api`.
- Don't use `asApp()` for user-initiated reads/writes (use `asUser()` so Jira permissions apply).
- Don't log note text in production logs (log keys and counts).
- Don't change the visual design.
