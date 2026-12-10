# Prompt 10 — Pattern detection (scheduled trigger), safety-lead approval, alerts in the next handover

> Run `/clear` in Claude Code (opened in `~/Desktop/safeshift`), then paste this prompt.

---

Read `prompts/PROJECT_CONTEXT.md`, `docs/ARCHITECTURE.md`, `forge-app/src/services/{trends,incidents,handover}.ts`,
`src/consumers/jobWorker.ts`, `src/lib/{kvs,llm,config}.ts`, and in the UI `components/lead/PatternCards.tsx`,
`components/overview/SafetyAlertCard.tsx`, `lib/actions.ts` (`approvePattern`, `dismissPattern`), `data/types.ts`
(`Pattern`) and `data/sample.ts` (`patterns`, `liveAlert`). Confirm `scheduledTrigger` details in the docs (intervals,
no user context, ≤ 5 per app, `timeoutSeconds`).

## Goal
Close the safety loop: SafeShift **finds patterns** in incidents (e.g. "4 falls on Ward B at night in 14 days —
usually 1"), shows them to the **safety lead** for review, and once **approved** they appear as a **Safety alert** on
the nurses' overview and at the top of the **next handover** for that ward and shift. This is the core "innovation"
story in the demo.

## Context
- Incidents are issues with `safeshift.kind = 'incident'` and `incident.{type,harm,occurredAt}` + `ward`, `shift`
  (seeded history includes Ward B night falls and Ward C late insulin).
- Handover draft already has an `alert` section slot; bundle has `alerts: []`; `list_safety_patterns` action exists.
- Config has `safetyLeads: string[]` (accountIds).

## Steps
1. **Pattern engine** `src/services/patterns.ts` → `scanPatterns()` (pure core + I/O wrapper):
   - **"Now"** = `config.clock.anchor` in demo mode (see prompt 04), else the real time. All windows below are relative to it.
   - Load incidents with `occurredAt` in the last **8 weeks** (JQL on `ssKind`/`ssOccurredAt`, paginate).
   - Group by `(type, ward, shift)`. For each group: `c14` = last 14 days, `c30` = last 30 days, `baseline14` = average
     14-day count over the 6 weeks before that, `bars` = 8 weekly counts (oldest → newest).
   - **Candidate** when `c14 >= 3 && c14 >= 2 * max(baseline14, 0.5)`. **Cross-ward** pattern when the same
     `(type, shift)` is a candidate on ≥ 2 wards → one combined pattern ("Falls on night shift · Wards B and C").
   - `severity`: critical if any `harm` severe or `c14 >= 5`; high if `c14 >= 4` or moderate harm; else medium.
   - Stable id: `${type}:${wardSlug}:${shift}`. Copy: LLM `chatJson` writes `title` (≤ 9 words), `detail` (≤ 25 words,
     factual, with numbers and the time-of-day cluster, e.g. "3 of 4 between 01:00 and 04:00; 3 near the toilet"),
     and a suggested `alertText` for nurses (≤ 30 words, action-first: "Night staff: offer toileting rounds at
     01:00 and 03:00 for falls-risk patients; bed rails and call bells checked at handover"). Template fallback when
     the LLM is unavailable. **Cost guard:** store `inputHash` (counts, bars, wards, incident keys) on the pattern and
     only call the LLM when it changes, so the hourly scan is usually LLM-free. Never overwrite a lead-edited `alertText`.
   - **Merge with stored state** in KVS `pattern:<id>`: keep `status`, `approvedBy`, `approvedOn`, edited `alertText`
     from earlier runs; update counts/bars/`lastSeen`. New patterns → `needs-review`. A pattern below threshold for 14
     days → `resolved` (approved alerts expire at `expiresAt`). Never re-open a pattern a lead `dismissed` unless
     `c14` grows by ≥ 2 since dismissal.
   - Shape (extend the UI `Pattern` type): `{ id, type, wards[], shift, severity, status: 'needs-review'|'in-handovers'|
     'watching'|'dismissed'|'resolved', title, detail, alertText, count: c14, unit: 'in 14 days', baseline, bars,
     incidentKeys[], firstSeen, lastSeen, approvedBy?, approvedOn?, expiresAt?, watchingSince? }`.
2. **Schedule it:**
   ```yaml
   scheduledTrigger:
     - key: pattern-scan-hourly
       function: pattern-scan
       interval: hour
   function:
     - key: pattern-scan
       handler: index.patternScan
       timeoutSeconds: 300
   ```
   Handle duplicate invocations (lock key `lock:patternScan` in KVS with a 10-minute expiry timestamp).
   Also push a `'patternScan'` job **10 s after every incident is created** (`queue.push({ body: { type:
   'patternScan' }, delayInSeconds: 10 })`) so the demo loop is instant.
3. **Approval** `src/services/patternReview.ts` (server-side check: `context.accountId` ∈ `config.safetyLeads`, else
   `AppError('NOT_SAFETY_LEAD')`):
   - `approve({ id, alertText, wards, days: 7|14 })` → `status: 'in-handovers'`, `approvedBy`, `approvedOn`,
     `expiresAt`; tag future incidents of the same type/ward/shift with `incident.patternId`.
   - `dismiss({ id, reason })` → `dismissed`; `watch({ id })` → `watching`; `undo({ id })` → previous status.
   - `scanNow()` → push a `patternScan` job (for the demo button).
4. **Alerts in the nurse view and handover:** `alertsFor({ ward, shift })` → approved, unexpired patterns that include
   this ward and shift. Use it in `ward.getShiftBundle` (`alerts`) and in `buildDraft` (one `alert` section per
   pattern: `title`, `lead` = "Approved by Ama D. (safety lead) · 2 days ago", `body` = `alertText`).
5. **Resolvers:** `patterns.list({ status? })`, `patterns.approve`, `patterns.dismiss`, `patterns.watch`,
   `patterns.undo`, `patterns.scanNow`. Update the `list_safety_patterns` action to use the real store.
6. **UI wiring** (same visuals):
   - `PatternCards`: real patterns grouped as in the mockup (needs review / in handovers / watching); sparkline from
     `bars`; **Approve** opens the existing confirmation Dialog — now with an editable `Textarea` for `alertText`
     (pre-filled), ward checkboxes, and a 7/14-day ToggleGroup → `patterns.approve` → toast "Pattern added to
     handovers · <wards joined, e.g. Ward B> will see it from <next shift start, e.g. 19:00>". Dismiss with Undo. A **Run scan now** button (agent icon)
     for leads. Non-leads see patterns read-only with a hint "Only safety leads can approve".
   - `SafetyAlertCard` (overview): renders `bundle.alerts[0]` with the existing siren styling + "+1 more" if needed.
7. **Tests:** run `scanPatterns` on the real `seedData.ts` → exactly two patterns (Ward B night falls c14 = 4; Ward C
   late insulin c14 = 3); fix the seed data, not the maths, if this fails. Also pattern maths on a fixed incident list (Ward B nights → candidate; scattered incidents → none;
   cross-ward merge; state merge keeps approval; dismissed doesn't reopen on +1).
8. Deploy (scheduled triggers start ~5 min after deploy). Commit: `Step 10: pattern detection, approval, alerts`.

## Acceptance checks
- After **Run scan now** (as a safety lead): "Falls · Ward B · nights" appears as *needs review* with 4 in 14 days
  and a sparkline; Ward C late insulin also appears.
- Approve it with edited alert text → the **overview** of Ward B shows the Safety alert; the next **Write handover**
  starts with that alert; the published Confluence page shows it in a warning panel.
- File a new fall incident from a Ward B night note → within ~30 s the pattern count goes up (job after create).
- A user who isn't a safety lead can't approve (friendly error, server-side).
- The hourly trigger runs (check `forge logs` after an hour or use a temporary `fiveMinute` interval while testing,
  then switch back to `hour`).
- Tests, typechecks, builds, `forge lint` pass.

## Don't
- Don't auto-approve or let the agent approve. Only the safety lead's click adds alerts to handovers.
- Don't show raw incident text in pattern cards — counts, times, wards, types only.
- Don't exceed 5 scheduled triggers; reuse the job queue for everything else.
