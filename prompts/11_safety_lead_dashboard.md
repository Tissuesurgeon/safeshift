# Prompt 11 — Safety lead dashboard on real data (KPIs, weekly chart, heat grid, learning summary)

> Run `/clear` in Claude Code (opened in `~/Desktop/safeshift`), then paste this prompt.

---

Read `prompts/PROJECT_CONTEXT.md`, `forge-app/src/services/{trends,patterns}.ts`, and in the UI
`components/lead/{SafetyLeadScreen,PatternCards,WeeklyChart,HeatGrid,LearningSummary}.tsx`,
`components/common/{KpiCard,Sparkline}.tsx`, `store/flow.ts` (`leadRange: '7d'|'30d'|'8w'`) and in `data/sample.ts`
the shapes of `leadKpis`, `weeklyIncidents`, `heatGrid`, `learningSummary`.

## Goal
The **Safety lead** tab runs entirely on real incident data across all wards: 4 KPI cards with sparklines, pattern
cards (from prompt 10), a stacked **Incidents by week** chart that follows the 7d / 30d / 8w toggle, a **ward ×
time-of-day heat grid**, and a **learning summary** drafted by the agent — plus a working **Export** (CSV).

## Context
- Incidents: issues with `safeshift.kind = 'incident'`, `incident.{type: fall|med|near|pressure|other, harm,
  occurredAt}`, `ward`, `shift`. Seeded 8 weeks of history across 5 wards. Patterns in KVS with statuses.
- Mockup shapes to reproduce exactly:
  - `leadKpis`: `{ id, icon, label, value, delta, tone: 'bad'|'good'|'flat', trend: number[], color }` ×4 —
    Incidents · 8 weeks (+% vs previous 8), Falls (share from the top ward+shift), Live patterns (n waiting for you),
    Report-to-review median hours (time from `occurredAt` to the issue's first transition out of the initial status;
    if unavailable, use created→resolved and label it accordingly).
  - `weeklyIncidents`: `[{ week: 'Nov 9', falls, medication, nearMiss, pressure }]`.
  - `heatGrid`: `{ rows: wards[], cols: ['07–11','11–15','15–19','19–23','23–03','03–07'], values: number[][] }`.
  - `learningSummary`: `{ label, title, body, actions: string[3], basedOn, shareWith: staff initials[] }`.

## Steps
1. **Trends service** `src/services/trends.ts` → `getLeadDashboard({ range: '7d'|'30d'|'8w' })`:
   - All ranges are relative to `config.clock.anchor` in demo mode (prompt 04), else the real time.
   - One paginated JQL fetch of incidents in the last 16 weeks (needed for the "vs previous 8" delta), fields
     minimal; compute everything in memory (pure functions in `src/services/trendMath.ts`).
   - Weekly buckets (week starts Monday, site timezone) for 8w; daily buckets for 7d; 30d → weekly buckets of the last
     5 weeks (label "Nov 9"). Chart keys `falls | medication | nearMiss | pressure` (`other` merged into nearMiss or
     shown as its own colour if > 0 — your call, keep the legend tidy).
   - Heat grid: count by ward × 4-hour block of `occurredAt` local time, over the selected range.
   - KPIs as above with `trend` arrays (8 points).
   - Keep `getWardSafetyTrends({ ward?, days })` (used by the action/MCP) built on the same math.
   - Cache the computed dashboard in KVS `cache:lead:<range>` for 2 minutes to save invocations.
2. **Learning summary** `src/services/learning.ts`: `chatJson` over aggregated numbers + approved patterns (no raw
   note text) → `{ title (≤ 10 words), body (≤ 60 words), actions: 3 concrete practice changes }`, label
   "Draft by SafeShift agent · <Month> learning summary", `basedOn` "24 incident reports · 12 handovers" from real
   counts (handovers from KVS `handover:*`). Template fallback from the top pattern. Cache for 6 h; "Regenerate"
   button for leads. **Share** button → copies a Markdown version to the clipboard (Custom UI allows clipboard-write)
   and optionally creates a Confluence page "Learning summary · <Month>" in the configured space via the publish
   helper (`asUser`).
3. **Export:** resolver `trends.exportCsv({ range })` returns CSV text (key, occurredAt, ward, shift, type, harm,
   status — **no descriptions**); the UI triggers a download via a Blob link (sandbox allows downloads).
4. **Resolvers:** `lead.dashboard({ range })`, `lead.learning({ regenerate? })`, `lead.shareLearning`,
   `trends.exportCsv`.
5. **UI wiring** (identical visuals): `SafetyLeadScreen` KPIs from data; `WeeklyChart` with real data and the range
   ToggleGroup bound to `flow.leadRange`; `HeatGrid` real values with the existing colour scale, numbers in cells and
   tooltips ("Ward B · 23–03 · 6 incidents"); `LearningSummary` real; skeletons + error/empty states ("No incidents
   in this range — nice."). "Ask about trends" opens Ask SafeShift prefilled with "Why is Ward B getting falls alerts?".
6. **Tests** for `trendMath`: week bucketing across a month boundary, 4-hour block mapping around midnight
   (23:30 → 23–03, 03:10 → 03–07), KPI delta maths, empty input.
7. Remove the remaining sample imports from `components/lead/*`. Deploy. Commit: `Step 11: safety lead dashboard on live data`.

## Acceptance checks
- Safety lead tab shows real numbers that match Jira (e.g. JQL count of Ward B night falls = the falls KPI story).
- Toggle 7d / 30d / 8w → the chart and heat grid change; the Ward B 23–03 cell is the hottest.
- Creating a new incident → after refresh (≤ 2 min cache) counts go up.
- Export downloads a CSV with no free-text descriptions.
- Learning summary shows an agent draft (or template label when AI is unavailable); Share copies Markdown / creates the page.
- `grep -rn "data/sample" src/components/lead` → nothing. Tests, typechecks, builds, `forge lint` pass.

## Don't
- Don't send raw notes to the LLM for the learning summary — aggregated numbers and pattern copy only.
- Don't recompute the dashboard on every render; one resolver call per range with caching.
- Don't change the chart library or styling.
