# SafeShift — frontend (React + shadcn/ui)

SafeShift is a ward-safety app for **Atlassian Codegeist 2026** (specialised industries / healthcare).
It joins up **shift handover** and **incident reporting**. A Rovo agent reads the night's notes and flags
anything that sounds like a fall, a medicine error or a near miss. A nurse can report each one in a single tap.
The agent then writes the handover page, and the safety lead sees the patterns.

This is the approved v2 **"Pulse"** design (`/workspace/safeshift-ui-v2`) rebuilt as a real React app with
shadcn/ui components. It is set up so it can move into **Forge Custom UI** later.

> **Sample data only.** Every patient is made up and shown as a **bed number + initials**. There are no names,
> dates of birth or hospital numbers. See `src/data/sample.ts`.

## Setup

```bash
pnpm install
pnpm dev          # http://localhost:5173
pnpm build        # type-check (tsc -b) + production build to dist/
pnpm preview      # serve dist/ on http://localhost:4173
```

| Script | What it does |
|---|---|
| `pnpm dev` | Vite dev server |
| `pnpm build` | `tsc -b` then `vite build` → `dist/` (relative asset paths, fonts bundled) |
| `pnpm typecheck` | TypeScript only |
| `pnpm lint` | oxlint |
| `pnpm preview` | Serve the build on port 4173 |
| `pnpm shots` | Playwright screenshots of every screen at 1440×900 → `screenshots/`. Needs `pnpm preview` running and Python Playwright installed. Uses `/usr/bin/google-chrome` unless you set `CHROME_PATH`. It fails if the console shows any error. |

**Stack:** Vite 8.3 · React 19.3 · TypeScript 7.0 · Tailwind CSS 4.3 (`@tailwindcss/vite`) · shadcn CLI 4.23
(style `radix-nova`, Radix primitives via `radix-ui` 1.8) · Recharts 3.8 (shadcn Charts) · cmdk 1.1 · Sonner 2.0 ·
lucide-react 1.73 · Geist + Geist Mono via `@fontsource-variable/*` 5.3 (bundled, **no Google CDN**).

## The flow

The top bar has a **Nurse / Safety lead** switch. In Nurse mode there is a 4-step shift-change stepper with a primary
button that changes with each step. Press **N** to go to the next step and **Ctrl/⌘ K** to ask SafeShift.

1. **Shift overview** `#overview`: countdown to handover, readiness ring, live safety alert, KPIs, patients ranked by risk, the agent's summary, tasks due.
2. **Review notes** `#notes`: the agent highlights the phrases it flagged. Each flag has *Report in one tap* or *Not an incident* (with Undo).
3. **Incident report** `#notes?sheet=1`: a slide-over **Sheet** with 7 of 9 fields pre-filled (marked `AI`), harm level, a pattern warning and an anonymous switch. Sending marks the note as reported and shows a toast.
4. **Write handover** `#handover`: the agent's progress on the left while the Confluence page streams in on the right. `?gen=0.36` freezes the stream partway through.
5. **Handover sent** `#published`: the published page, who on the day team has read it, and an *I've read the handover* button.
6. **Safety lead** `#lead`: KPIs, pattern cards (approving one opens a **Dialog**), a stacked weekly chart, a ward × time heat grid and the agent's learning summary. The range toggle changes the chart.

**Ask SafeShift** has two entry points: a **Command** bar (Ctrl/⌘ K, `?cmd=1` opens it with a sample answer) and a floating chat panel (`?panel=1`).
Add `?theme=light` to any URL to see the light theme.

## Project structure

```
src/
  App.tsx                 shell: top bar, flow bar, current screen, sheet, command bar, agent panel, toaster
  index.css               design tokens (shadcn CSS variables) for dark (default) and light
  styles/effects.css      Pulse effects: agent orb, gradient border, glows, streaming caret, shimmer
  store/flow.ts           tiny store (useSyncExternalStore) + hash routing and deep-link params
  data/
    types.ts              typed models (Patient, ShiftNote, Pattern, …)
    sample.ts             SAMPLE DATA: beds + initials only
  lib/
    actions.ts            user actions + Sonner toasts (send report, publish, approve pattern…)
    severity.ts           severity → colour, word and icon (never colour on its own)
    theme.ts              dark/light theme store (toggles `.dark` on <html>)
    utils.ts              cn()
  components/
    ui/                   shadcn/ui components (added with the CLI, then themed)
    common/               shared bits: Orb, SevBadge, NurseAvatar, BedChip, KpiCard, Sparkline, CountUp…
    shell/                TopBar, FlowBar (stepper / lead tabs)
    overview/             HeroCard, SafetyAlertCard, PatientList, AgentSummaryCard, TasksDue, OverviewScreen
    notes/                NoteCard, ReadinessChecklist, NotesScreen
    incident/             IncidentSheet
    handover/             AgentRunCard, HandoverDoc, HandoverScreen
    published/            PublishedScreen
    lead/                 PatternCards, WeeklyChart, HeatGrid, LearningSummary, SafetyLeadScreen
    agent/                CommandBar, AgentPanel (floating button + chat)
scripts/shoot.py          Playwright screenshots + console-error check
screenshots/              01–09 as in the brief, plus extras (10 toast, 11–12 light theme)
```

## shadcn/ui components used

| Component | Where |
|---|---|
| **Button** (+ custom `brand`, `agent`, `danger`, `soft` variants and `xl` size) | everywhere: stepper buttons, hero actions, note flags, sheet footer, pattern actions |
| **Card** | KPI cards, hero, safety alert, patients, notes, checklist, agent run, Confluence doc, read receipts, patterns, charts, learning summary, chat panel |
| **Badge** (+ `critical` / `high` / `medium` / `low` / `ok` / `neutral` / `agent` variants) | severity pills, statuses, "Written by SafeShift agent" |
| **Tabs** | Nurse / Safety lead switch, patient filter (All / Watch / Mine), safety-lead section tabs |
| **Sheet** | incident report slide-over |
| **Dialog** | "Add to handovers?" confirmation, and the container for the command bar |
| **Command** | Ask SafeShift (Ctrl/⌘ K): actions, questions, answer with sources |
| **Tooltip** | staff avatars, theme/bell buttons, sample-data tag, heat-grid cells, floating agent button |
| **Avatar** (+ AvatarGroup) | staff initials (never patients), note authors, read receipts, "share with" |
| **Progress** | patient risk meters, "% ready" bar |
| **Checkbox** | "Already done" in the incident sheet |
| **Switch** | "Send without my name" |
| **Toggle Group** | harm level, note filters, safety-lead time range |
| **Select** | ward switcher (top bar), incident type |
| **Textarea / Input / Label** | incident fields, chat input |
| **Separator** | top bar divider, checklist rows, read receipts |
| **ScrollArea** | incident sheet body, chat thread |
| **Sonner** | toasts: report sent, not an incident (Undo), handover published, acknowledged, pattern approved, link copied |
| **Chart** (Recharts) | stacked "Incidents by week" bar chart, KPI sparklines |
| **Kbd** | shortcut hints (Ctrl K, N, esc, ↑ ↓ ↵) |

These were left hand-built because no shadcn component fits: the readiness ring (SVG), the heat grid, the alert bars
and the agent orb.

## Design tokens → Atlassian design tokens (Forge)

All colours live in CSS variables in `src/index.css` (`:root` = light, `.dark` = dark, which is the default).
Tailwind reads them through `@theme inline`, for example `bg-s2`, `text-crit` and `text-brand`. To move to Forge,
point each variable at the matching Atlassian token and keep the Pulse hex as the fallback:

| SafeShift variable | Atlassian token (CSS var) | Note |
|---|---|---|
| `--background` | `elevation.surface` (`--ds-surface`) | page |
| `--card`, `--surface-1` | `elevation.surface.raised` (`--ds-surface-raised`) | cards |
| `--popover` | `elevation.surface.overlay` (`--ds-surface-overlay`) | sheet, dialog, command |
| `--surface-2`, `--muted`, `--field` | `elevation.surface.sunken` / `color.background.input` | wells, inputs |
| `--surface-3`, `--secondary`, `--accent` | `color.background.neutral` (`--ds-background-neutral`) | chips, hover |
| `--foreground` | `color.text` (`--ds-text`) | |
| `--text-2` | `color.text.subtle` (`--ds-text-subtle`) | |
| `--muted-foreground` | `color.text.subtlest` (`--ds-text-subtlest`) | |
| `--faint` | `color.text.disabled` (`--ds-text-disabled`) | |
| `--border` / `--line-strong` / `--input` | `color.border` / `color.border.bold` / `color.border.input` | |
| `--ring` | `color.border.focused` (`--ds-border-focused`) | |
| `--primary`, `--brand` (mint) | keep as app accent, or `color.background.accent.teal.bolder` | Atlassian brand is blue; mint is SafeShift's own accent |
| `--brand-soft` | `color.background.accent.teal.subtlest` | |
| `--brand-3` (agent violet) | `color.background.discovery.bold` / `color.text.discovery` | Atlassian uses "discovery" (purple) for new/AI things |
| `--sev-critical` / `-soft` | `color.background.danger.bold` · `color.text.danger` / `color.background.danger` | |
| `--sev-high` / `-soft` | `color.text.accent.orange` / `color.background.accent.orange.subtler` | |
| `--sev-medium` / `-soft` | `color.background.warning.bold` · `color.text.warning` / `color.background.warning` | |
| `--sev-low` / `-soft` | `color.background.information.bold` · `color.text.information` / `color.background.information` | |
| `--shadow-card` / `--shadow-float` | `elevation.shadow.raised` / `elevation.shadow.overlay` | |
| `--radius` | `border.radius.*` | |
| `--agent-gradient` | no token, keep custom | marks AI-made content |

Example: `--background: var(--ds-surface, #06070B);`

## Forge Custom UI notes

- **Theme:** call `view.theme.enable()` from `@forge/bridge`. It sets `data-color-mode="light|dark"` on `<html>` and loads the `--ds-*` variables. Switch the dark variant to match: `@custom-variant dark (&:is([data-color-mode="dark"] *));` and use `[data-color-mode="dark"]` instead of `.dark` in `index.css`. Drop `lib/theme.ts` (Jira controls the theme).
- **Build:** `vite.config.ts` uses `base: "./"`, so `dist/` works as a Custom UI `resource` (`path: dist`). Vendors are split into chunks (react / radix / charts / vendor), and no chunk is over 500 kB.
- **No external requests:** fonts come from `@fontsource-variable/*` and icons from `lucide-react`, all bundled. Nothing loads from a CDN, so the default Forge CSP is fine.
- **Inline styles:** Radix, Recharts and Sonner set inline `style` attributes. Add this to the manifest:
  ```yaml
  permissions:
    content:
      styles:
        - "unsafe-inline"
  ```
- **Routing:** hash routing only, with no server. You can swap it for `view.createHistory()` to sync with the Jira URL.
- **Data:** replace `src/data/sample.ts` with `invoke()` calls to resolvers. The store and components already use the typed models in `data/types.ts`.

| UI | Forge / Atlassian |
|---|---|
| Whole app | Custom UI on `jira:globalPage` / `jira:projectPage` |
| Notes, tasks, patients | Jira issues (custom "Shift note" type: bed, initials, time) |
| Flags + pre-fill | Rovo agent action / Forge function |
| Incident sheet → Send | Jira Service Management request |
| Write handover + stream | Rovo agent → Confluence page; progress via Forge Realtime or polling |
| Read receipts | Forge storage |
| Patterns, heat grid, trends | Forge function over JSM incidents; Forge SQL/KVS; optional MCP server |
| Ask SafeShift (Ctrl/⌘ K + panel) | Rovo agent chat, limited to ward data |
| Approve pattern | Forge storage flag, added to the next handover |

## Accessibility notes

- Severity always appears as a **colour, a word and an icon**. Heat-grid cells show their number, and each cell has a tooltip.
- Focus rings use the brand colour (`--ring`). The Sheet, Dialog and Command trap focus and close with Esc.
- When the incident sheet opens, focus goes to the AI-written "What happened" text so the nurse checks it first.
- Animations stop when the user has `prefers-reduced-motion` set.
