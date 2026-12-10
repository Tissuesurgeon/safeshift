# SafeShift test plan

Status key: ✅ pass · ❌ fail · ⏳ not run yet · — not applicable.
"Auto" = covered by automated tests (`npm test` in `forge-app/`, `pnpm smoke` in `forge-app/static/safeshift/`).

## Automated

| Suite | What it covers | Status |
|---|---|---|
| `test/detect.test.ts` | Rules engine on all 16 seeded notes; phrase is a verbatim substring ≤ 120 chars | ✅ |
| `test/patterns.test.ts` | Seed → exactly 2 patterns (Ward B night falls c14 = 4, Ward C night med c14 = 3); scattered → none; baseline rise; cross-ward merge; approval/edits kept; dismissal not reopened on +1; resolve after 14 days; time clusters | ✅ |
| `test/trendMath.test.ts` | 4-hour blocks around midnight; Monday weeks across a month boundary; KPI deltas; empty input | ✅ |
| `test/handover.test.ts` | Storage-format escaping (`<script>`, `&`, quotes), status lozenges, Jira links; template fallback cards/rows; title format | ✅ |
| `test/mapping.test.ts` | Identifier guard (names, DOB, NHS/hospital numbers, dates) + no false positives on seeded notes; bed/initials validation; phrase marking; dismissed flags hide the phrase; task state; readiness | ✅ |
| `pnpm smoke` | Every route in standalone mock mode (overview, notes, incident sheet, handover stream, published, lead, command bar, chat panel, light theme): 0 console errors, 0 blank screens | ✅ |

## States per surface

| Surface | Loading | Empty | Error + Retry | Not configured | No permission | AI off | No Confluence | Jira mode (no JSM) | No Rovo |
|---|---|---|---|---|---|---|---|---|---|
| Global page · overview | skeletons ✅ auto | "No patients yet" ✅ | ErrorCard ✅ | admin → setup; others → "Ask your Jira admin…" ✅ | ErrorCard PERMISSION ⏳ | summary "from your notes" ✅ | — | — | — |
| Notes + incident sheet | skeletons ✅ | "No notes" ✅ | ✅ | ✅ | send fails with hint ⏳ | prefill "filled in from rules" ✅ | — | footer "Jira · ward project", toast "Logged as a Jira issue" ⏳ | — |
| Handover (write) | agent steps + shimmer ✅ auto | "Quiet shift" ✅ | job error card + Try again ✅ | ✅ | — | "Built from your notes" badge ✅ | — | — | — |
| Handover sent | skeleton ✅ | "No handover published yet" ✅ | ✅ | ✅ | publish PERMISSION hint ⏳ | — | "Saved in SafeShift" + Copy as text ⏳ | — | — |
| Safety lead | skeleton KPIs/chart/grid ✅ | "No patterns right now", "No incidents in this range — nice." ✅ | ✅ | ✅ | non-lead: read-only + "Only safety leads can approve" ⏳ | learning "Built from your data" ✅ | Share copies Markdown ⏳ | — | — |
| Setup (admin page) | skeleton ✅ | "No suitable project yet" ✅ | ✅ | first-run title ✅ | non-admin card ✅ | — | Confluence row "Not available" + select disabled ⏳ | switch on, desk selects hidden ✅ | Rovo row "Not available" ⏳ |
| Issue panel | skeleton ✅ | "Not a SafeShift item." ✅ | → "Not a SafeShift item." ✅ | — | — | — | — | — | — |
| Ask SafeShift (Ctrl/⌘K, chat) | spinner ✅ auto | — | "Couldn't answer that" ✅ | ErrorCard ⏳ | — | "Answered from rules" ✅ | — | — | no "Continue in Rovo" button ✅ |
| Rovo agent + actions | — | — | `{ error: { code, message, hint } }` ✅ | NOT_CONFIGURED message ⏳ | PERMISSION ⏳ | template handover ⏳ | publish → in-app ⏳ | create → Jira ⏳ | n/a |
| MCP tools | — | — | same envelope ✅ | ⏳ | ⏳ | — | — | — | — |
| Triggers / scheduled scan / consumer | — | — | logs a code, never throws to the platform ✅ | scan skips (warn) ✅ | — | template copy ✅ | — | — | — |

## Behaviour checks

| # | Check | Status |
|---|---|---|
| 1 | Double-clicking Send / Publish / Load sample ward can't double-submit (buttons disabled while pending + server KVS locks per note / per handover / sample data) | ✅ code · ⏳ live |
| 2 | Incident create is idempotent per note (second call returns `duplicate: true`) | ✅ code · ⏳ live |
| 3 | Publishing twice updates the same Confluence page (version 2) | ⏳ |
| 4 | Seeding twice replaces the sample ward (no duplicates) | ⏳ |
| 5 | Anonymous report: created as app, labelled `ss-anonymous`, reporter must be able to see the note; accountId never stored or logged | ✅ code · ⏳ live |
| 6 | 429/503 from Jira/JSM/Confluence → up to 2 retries with backoff (Retry-After honoured); then `RATE_LIMITED` | ✅ code |
| 7 | JQL pagination > 100 items (seed creates 112+ issues; dashboard reads all incidents) | ⏳ live |
| 8 | N doesn't fire while typing or with any dialog open; Ctrl/⌘K toggles Ask; Esc closes overlays | ✅ code · ⏳ manual |
| 9 | Non-admin can't save setup or seed; non-lead can't approve/dismiss/scan or regenerate/publish the learning summary (server-side) | ✅ code · ⏳ live (second user) |
| 10 | No note text, descriptions or accountIds in logs (`forge logs` while running the demo) | ✅ code review · ⏳ live |

## Manual runs (demo site)

| Run | Steps | Status |
|---|---|---|
| (a) Admin | Setup → Make me a safety lead → Load sample ward → overview → report the fall → write + publish handover → read receipt → Run scan now → approve pattern → overview alert → handover alert | ⏳ |
| (b) Second user (non-admin, non-lead) | Nurse flow works; setup shows "Only Jira admins…"; pattern cards read-only | ⏳ needs a test user invited to the site |
| (c) Confluence disconnected (simulate) | Publish → "Saved in SafeShift" + Copy as text | ⏳ |
| (d) Jira mode | Setup switch on → incident becomes a Jira issue labelled `ss-incident` | ⏳ |
| (e) Rovo Chat | Agent appears with 4 starters; summary, incidents, two-step create, draft + publish, name/DOB refusal | ⏳ |
| (f) MCP | Admin enables tools; Claude Code connects; `get_handover`; `create_incident` preview creates nothing | ⏳ |
| (g) Fresh-site rehearsal | `forge uninstall` → `forge install` → setup → seed → full demo, timed (target < 3 min) | CLI part ✅ 10 Dec (uninstall 1m22s, install Jira + Confluence 1m20s, new installation c041af29); setup → seed → demo ⏳ |

## Known issues / workarounds

- KVS has no atomic compare-and-set, so the locks are best-effort (they stop double clicks and duplicate events, not a perfectly simultaneous race from two browsers).
- The lead dashboard and learning summary caches are shared across users (aggregate counts only, no patient data); they refresh within 2 min / 6 h.
- The fourth lead KPI is "No or low harm %" rather than "report to review": seeded history has no review timestamps.
