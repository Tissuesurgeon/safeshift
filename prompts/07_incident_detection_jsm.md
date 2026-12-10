# Prompt 07 — Incident detection (rules + Forge LLM) and the one-tap pre-filled incident in JSM

> Run `/clear` in Claude Code (opened in `~/Desktop/safeshift`), then paste this prompt.

---

Read `prompts/PROJECT_CONTEXT.md`, `prompts/REFERENCES.md` (Forge LLMs + JSM rows), `docs/ARCHITECTURE.md`,
`forge-app/src/services/*`, `src/lib/{jira,jsm,kvs,config,errors}.ts`, and in the UI
`components/incident/IncidentSheet.tsx`, `components/notes/NoteCard.tsx`, `lib/actions.ts`, `data/sample.ts`
(`incidentPrefill`, `incidentTypes`, `harmLevels`). Check the Forge MCP docs for: the `llm` module, `@forge/llm`
`chat()`/`list()`, the `trigger` module filter options, and JSM `POST /rest/servicedeskapi/request`.

## Goal
1. SafeShift **flags possible incidents** in notes — falls, medication errors, near misses — highlighting the exact
   phrase, with a confidence score. Works with a **rules engine alone**, and gets smarter with the **Forge LLM**.
2. **Report in one tap:** the incident Sheet opens **pre-filled** (7 of 9 fields, marked `AI`), the nurse checks it, and
   **Send** creates a real **Jira Service Management request** (fallback: Jira issue labelled `ss-incident`), linked to
   the note. **Not an incident** dismisses with Undo.

## Context
- Notes are Jira Task issues with the `safeshift` property (`kind: 'note'`, `flag?`). Config has
  `incidentMode: 'jsm'|'jira'` and `jsm: { serviceDeskId, requestTypeId, projectKey }`.
- UI already has the Sheet (Sheet, Textarea, ToggleGroup harm levels, Select type, Checkbox "Already done",
  Switch "Send without my name", pattern warning) and actions `sendReport`, `dismissFlag` in `lib/actions.ts`.

## Steps
1. **LLM helper** `src/lib/llm.ts`:
   - Add to manifest `llm: [{ key: safeshift-llm, model: [claude] }]`; `npm i @forge/llm`. (This is a **major
     version** — run `forge install --upgrade` after deploy and approve.)
   - `pickModel()`: call `list()` once per invocation, choose the first `status: 'active'` model of class `sonnet`
     (fallback `haiku`); cache in memory. Never hard-code a single model id.
   - `chatJson<T>({ system, user, schemaHint, maxTokens })`: calls `chat()` with **no** `temperature`/`top_p` (some
     models reject them), extracts the first JSON object from the reply, validates with a tiny hand-written validator
     (or `zod` if you add it), returns `{ ok: true, data, usage } | { ok: false, reason }`. 20 s guard inside UI
     resolvers. Log only token usage and timings, never prompt text.
   - `llmAvailable()` → false if the module/approval is missing or the last call failed in the past 5 min (store a
     flag in KVS `llm:health`).
2. **Detection** `src/services/detect.ts`:
   - `detectRules(text)`: dictionaries + regexes, e.g. fall: `found (him|her|them|pt|patient)? ?on the floor`, `slid
     (off|out of)`, `\bfell\b`, `unwitnessed fall`, `climb(ing|ed)? (over )?(the )?bed ?rail`; med: `given (at|late)`,
     `\bmissed (dose|insulin|medication)`, `wrong (dose|patient|drug)`, `double dose`, `pump alarm`, `omitted`;
     near: `nearly`, `almost (given|fell)`, `caught (before|in time)`, `near miss`, `wrong wristband`. Returns
     `{ kind, label, type, confidence (60–85), phrase }` with `phrase` = the exact matched substring (expanded to the
     clause, ≤ 120 chars).
   - `detectLlm(notes[])`: one batched call for up to 20 notes; system prompt: "You are a patient-safety reviewer on a
     hospital ward. For each note decide if it describes a fall, a medication error, a near miss, or none. Quote the
     exact phrase from the note. Be conservative; ordinary care is 'none'. Output JSON." The quoted phrase **must be a
     substring** of the note, else discard the LLM result for that note and use the rules result.
   - `scanNotes({ ward, shiftDate })` → for each note without a final status (`reported`/`dismissed`), merge
     rules + LLM (LLM wins when valid; confidence = LLM's, capped 99), write `flag` to the property with
     `source: 'rules'|'llm'`, `status: 'open'`. Never overwrite a `reported` or `dismissed` flag.
3. **Auto-scan new notes** — manifest:
   ```yaml
   trigger:
     - key: note-created
       function: on-note-event
       events: [avi:jira:created:issue, avi:jira:updated:issue]
       filter:
         ignoreSelf: true
   ```
   `src/triggers/issueEvent.ts`: ignore anything without label `ss-note`; run detection for that single note as app;
   set the property. (Confirm `filter.ignoreSelf` support in the docs; if missing, compare `atlassianId` / use the
   `selfGenerated` field to avoid loops.)
4. **Prefill + create** `src/services/incidents.ts`:
   - `prefill({ noteKey })` → `{ type, when, where ('Ward B · Bed 07'), what (factual, 2–3 sentences, no blame, no
     names — LLM with rules/template fallback), done: [{label, checked}] (e.g. "Doctor informed", "Neuro obs started" —
     extracted from the note), harm suggestion, aiFields: string[], patternWarning? }`. `patternWarning` = count of
     similar incidents on this ward+shift in 14 days (JQL on `ssIncidentType`, `ssWard`, `ssShift`, `ssOccurredAt`).
   - `create({ noteKey, type, harm, what, when, where, done, anonymous })`:
     - **JSM mode**: before first use, check the request type's fields
       (`GET /rest/servicedeskapi/servicedesk/{id}/requesttype/{rtId}/field`); if anything other than
       summary/description is required, return a clear error and suggest Jira mode in setup.
       `POST /rest/servicedeskapi/request` with `{ serviceDeskId, requestTypeId, requestFieldValues: { summary:
       'Fall · Ward B · Bed 07 · night', description } }` — `asUser()` normally; when `anonymous` use `asApp()` so the
       nurse's account isn't the reporter, and don't store their accountId anywhere. **If the as-app request fails**
       (403 or 400: the app user often can't raise requests on a customer's desk), don't fall back to `asUser()`, because that
       would reveal the reporter. Create the Jira-mode issue as app instead, with label `ss-anonymous`, and tell the nurse
       "Sent anonymously as a Jira issue". Add a test for this path.
     - **Jira mode** (or JSM failure with a retry-safe fallback): create a Task in the ward project with labels
       `safeshift ss-incident ward-b shift-night`.
     - Then set the `safeshift` property on the new issue (`kind: 'incident'`, `incident: { type, harm, noteKey,
       occurredAt, anonymous }`), create an issue link "Relates" to the note (`POST /rest/api/3/issueLink`), and set
       the note's `flag.status = 'reported'`, `flag.incidentKey`. Return `{ key, url, mode }`.
     - Idempotency: if the note already has `incidentKey`, return it instead of creating a duplicate.
   - `dismiss({ noteKey, reason? })` / `restore({ noteKey })` — set `flag.status`; store dismissals in KVS
     `feedback:<noteKey>` (kept for the safety lead to review and for tuning rules later; UI copy says "Feedback saved", **not** "the agent will learn").
5. **Resolvers**: `notes.scan`, `incident.prefill`, `incident.create`, `flag.dismiss`, `flag.restore`.
6. **UI wiring** (keep the Sheet's look):
   - `IncidentSheet`: `useIncidentPrefill(noteKey)`; skeleton while loading; fields marked `AI` from `aiFields`;
     focus still lands on "What happened"; Send → `useCreateIncident` → success toast
     `Incident SUP-12 sent` with description "Jira Service Management · linked to WARD-7" and **View** (`router.open`
     the issue URL). In Jira mode: "Logged as a Jira issue".
   - `NoteCard`: "Report in one tap" → open sheet; "Not an incident" → `useDismissFlag` + Undo; after reporting show
     the incident key chip. Add a "Re-scan notes" button in NotesScreen header (agent gradient icon) → `notes.scan`.
   - Show a small muted line when detection used rules only: "Checked with SafeShift rules (AI unavailable)".
7. **Scopes:** `write:servicedesk-request`, `read:servicedesk-request`, `write:jira-work` (already), issue-link write is
   covered by `write:jira-work` — confirm with `forge lint`. Deploy + `forge install --upgrade`.
8. **Tests** (Vitest): rules engine against all seeded note texts (fall note → fall, late insulin → med, ordinary note
   → none), phrase-is-substring guard, idempotent create (mock the Jira layer).
9. Commit: `Step 07: incident detection + one-tap JSM incident`.

## Acceptance checks
- Click **Re-scan notes** → the fall (Bed 07), late insulin (Bed 15) and near-miss notes get flags with highlighted
  phrases; ordinary notes don't.
- Create a new note "Found Bed 03 on the floor at 05:40, no injury" → within ~1 minute it shows a fall flag (trigger).
- **Report in one tap** → Sheet pre-filled → Send → a **JSM request** appears in the service desk queue with the
  summary/description; it's linked to the note; the note shows the incident key; a second Send doesn't duplicate.
- Toggle "Send without my name" → the request's reporter is the app, not me.
- Switch setup to "Log incidents as Jira issues" → Send creates a Jira issue labelled `ss-incident` instead.
- Temporarily make `chatJson` fail → detection and prefill still work from rules/templates and the UI says so.
- `npm test`, typechecks, `pnpm build`, `forge lint` pass.

## Don't
- Don't let the LLM invent text in the highlight — the phrase must be in the note.
- Don't auto-send incidents. Only the nurse's click sends.
- Don't store or log the reporter's accountId for anonymous reports.
- Don't add external egress; the Forge LLM runs on Atlassian infrastructure.
