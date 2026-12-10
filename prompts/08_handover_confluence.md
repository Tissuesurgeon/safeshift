# Prompt 08 — Generate the handover (async job + Forge LLM) and publish it to Confluence

> Run `/clear` in Claude Code (opened in `~/Desktop/safeshift`), then paste this prompt.

---

Read `prompts/PROJECT_CONTEXT.md`, `docs/ARCHITECTURE.md`, `forge-app/src/consumers/jobWorker.ts`,
`src/lib/{llm,kvs,confluence,config}.ts`, `src/services/*`, and in the UI `components/handover/{AgentRunCard,
HandoverDoc,HandoverScreen}.tsx`, `components/published/PublishedScreen.tsx`, `lib/actions.ts` (`publishHandover`,
`acknowledgeHandover`), `store/flow.ts` (`genFreeze`, `genRun`), `data/types.ts` (`HandoverSection`, `WatchCard`,
`DocRow`) and `data/sample.ts` (`agentRunSteps`, `handoverDoc`, `dayTeamReads`). Check the Confluence v2 pages and
footer-comments APIs and their scopes in the docs.

## Goal
Step 3–4 of the nurse flow for real: **Write handover** starts a background job that reads the shift's notes, tasks,
incidents and approved safety alerts, writes a structured handover (LLM + template fallback), and **streams it into
the existing HandoverDoc view**. The nurse reviews it and clicks **Publish** → a real **Confluence page** in the
configured space. **Handover sent** shows the page and real read receipts ("I've read the handover").

## Context
- Job queue `safeshift-jobs` + `job:<id>` progress in KVS exist (prompt 04). LLM helper `chatJson` + `llmAvailable`
  exist (prompt 07). Config may have `confluence: { spaceId, spaceKey }` or none (not connected).
- Async consumers have **no user context**, so the job only *drafts*; **publishing is a user action** (resolver,
  `asUser()`), which is also our human-in-the-loop step.

## Steps
1. **Handover model** in `src/shared/types.ts` — reuse the UI's `HandoverSection` union exactly:
   `HandoverDraft { id; ward; shift; shiftDate; title; subtitle; meta; sections: HandoverSection[]; source: 'llm'|'template' }`.
   Sections, in order:
   1. `alert` "Safety alert" — one per **approved** pattern for this ward + shift (from KVS `pattern:*`, prompt 10;
      return none until then).
   2. `cards` "Patients to watch" — critical/high patients + anyone with an open/reported flag: `WatchCard { bed,
      initials, risk, summary (≤ 25 words), action (≤ 12 words, starts with a verb) }`.
   3. `rows` "Tasks for the day team" — open/overdue tasks (`key`, `what`, status `Overdue`/`Due 07:30`).
   4. `rows` "Incidents reported this shift" — incidents linked to this shift's notes (`key`, `what`, `Sent`).
   5. A closing line "All other patients settled overnight" when true.
2. **Draft service** `src/services/handover.ts` → `buildDraft({ ward, shiftDate }, onProgress)`:
   - Gather data via the existing services (as app, inside the job).
   - LLM: one `chatJson` call that receives patients + their notes (beds/initials only) and returns
     `{ cards: [{ bed, summary, action }] }`. System prompt: "You write nursing shift handovers. Be factual, brief,
     and clinical. Use bed numbers and initials only. Never invent observations not in the notes. Put the action
     first for anything time-critical." Validate that every `bed` exists; drop anything else.
   - Template fallback when the LLM is unavailable/invalid: summary = patient `why`, action = `next` + `due`.
   - Call `onProgress(stepIndex, partialSections)` after each stage so the UI can stream: steps =
     `["Reading 16 shift notes", "Checking 11 tasks", "Looking for safety alerts", "Writing patients to watch",
     "Ready for your review"]` (numbers from data).
3. **Worker:** add job type `'handover'` to `jobWorker` → writes `job:<id>` with `steps`, `progress`, and
   `result.draft` (partial while running). Also save the finished draft to `handover:<ward>:<shiftDate>:draft`.
4. **Publish** `src/services/publish.ts` (called from a resolver, `asUser()`):
   - Convert the draft to **Confluence storage format** (XHTML): an intro panel ("Written by SafeShift agent · reviewed
     by <name>"), `status` macros for severity (Red/Yellow/Green with the word, never colour alone), an
     info/warning macro for safety alerts, tables for tasks and incidents, links to Jira issues
     (`<a href="{siteUrl}/browse/KEY">`). **Escape all text** (no raw HTML from notes).
   - Parent page "SafeShift handovers" in the space: find by title (`GET /wiki/api/v2/pages?space-id=…&title=…`) or
     create once; store its id in config.
   - Title `Handover · Ward B · Night · 13→14 Nov 2026`. If that page exists, **update** it (PUT with
     `version.number + 1`); else `POST /wiki/api/v2/pages` with `{ spaceId, status: 'current', title, parentId,
     body: { representation: 'storage', value } }`.
   - Save `handover:<ward>:<shiftDate>` → `{ pageId, url, title, publishedAt, publishedBy (accountId), draftId }`.
   - **No Confluence?** Save the published draft in KVS only and return `{ url: null, inApp: true }` — the UI shows
     the in-app page plus "Copy as text".
5. **Acknowledge** `handover.ack({ ward, shiftDate })` (asUser): KVS `read:<ward>:<shiftDate>:<accountId>` →
   `{ at, name }`, and add a Confluence **footer comment** "Read by Kwame O. at 07:05 via SafeShift" (v2
   footer-comments API). `handover.reads(...)` returns the list for read receipts; the "expected day team" list comes
   from config staff for now (Teamwork Graph may replace it in prompt 13).
6. **Resolvers:** `handover.start` → `{ jobId }`; `jobs.get` (exists); `handover.publish({ jobId | draft })`;
   `handover.get({ ward, shiftDate })`; `handover.ack`; `handover.reads`.
7. **UI wiring** (same visuals):
   - `HandoverScreen`: on entering `#handover`, if no draft for this shift → `handover.start`; poll `jobs.get` every
     800 ms; `AgentRunCard` renders `job.steps` (done/active/pending with the orb), `HandoverDoc` renders
     `job.result.draft.sections` as they arrive with the existing streaming caret/shimmer. "Start again" → new job.
     Keep `?gen=0.36` working (freeze display at that fraction) for screenshots.
   - The primary stepper button "Publish handover" → `handover.publish` → `flow.go('published')` → toast "Handover
     published · Ward B · Day team notified" with **Open** → `router.open(url)`.
   - `PublishedScreen`: real title/link, read receipts from `handover.reads`, **I've read the handover** →
     `handover.ack` (disabled after). Label "Written by SafeShift agent" only when `source === 'llm'`.
8. **Scopes** (confirm with lint/docs): `read:page:confluence`, `write:page:confluence`, `write:comment:confluence`
   (+ `read:space:confluence` from prompt 04). Deploy, `forge install --upgrade`, confirm Confluence is connected.
9. **Tests:** storage-format converter escapes `<script>` and `&`; template fallback produces all sections; title format.
10. Commit: `Step 08: handover job + Confluence publishing + read receipts`.

## Acceptance checks
- Clicking **Write handover** shows the agent steps ticking and the document filling in section by section (in < 30 s).
- **Publish** creates a Confluence page under "SafeShift handovers" in my space with status lozenges, tables and
  working Jira links; publishing again updates the same page (version 2), not a duplicate.
- **I've read the handover** adds my receipt in SafeShift and a footer comment on the Confluence page.
- With the LLM disabled (simulate), the handover still generates from templates and the label changes.
- With Confluence not connected (simulate by throwing in `confluence.ts`), publishing shows the in-app page + copy.
- `forge logs` shows the job finishing; no note text in logs.
- Tests, typechecks, `pnpm build`, `forge lint` pass.

## Don't
- Don't publish automatically — the nurse presses Publish.
- Don't put names or identifiers in the page — beds + initials; staff by first name + initial.
- Don't block a resolver on the LLM for the whole handover — the job does that.
