# SafeShift — project context (read this first in every Claude Code session)

> Every prompt in this folder tells Claude Code to read this file. A short version of it lives in the repo-root
> `CLAUDE.md`, which Claude Code loads automatically.

## What we are building
**SafeShift** is a ward-safety app for **Atlassian Codegeist 2026** (category: *Apps for Specialized Industries* —
healthcare). It joins **shift handover** and **near-miss / incident reporting** into one loop:

1. Nurses' **shift notes and tasks live as Jira issues** (in a normal Jira project, e.g. key `WARD`).
2. SafeShift reads the notes and **flags possible incidents** (falls, medication errors, near misses), highlighting the exact phrase.
3. The nurse files a **one-tap, pre-filled incident** in **Jira Service Management** (fallback: a Jira issue labelled `ss-incident`).
4. SafeShift **drafts a structured handover** and **publishes it as a Confluence page**.
5. A scheduled job **spots patterns** (e.g. "4 falls on Ward B at night in 14 days"). After the **safety lead approves**
   a pattern, it appears as a **safety alert in the next handover** for that ward and shift.
6. The **safety lead view** shows pattern cards, a weekly incidents chart and a ward × shift heat grid.
7. A **Rovo agent** ("SafeShift") does the same work in Rovo Chat via reusable **actions** and **skills**, and the same
   actions are exposed to outside AI tools through a **`rovo:mcp`** server.

**Sample data only.** Patients are always **bed number + initials** (e.g. "Bed 07 · M.A."). Never add names, dates of
birth, hospital numbers, addresses or any other identifier. All demo content is made up.

## Hackathon facts that shape the build
- Deadline: **Tue 22 Dec 2026, 12:00 PM PT = 8:00 PM Accra (GMT)**. Video must be **< 5 min**, public on YouTube, no copyrighted music.
- Must be a **Forge app** (manifest + at least one module) that integrates Jira / Confluence / JSM / Rovo.
- Judges install it from an **installation link** (Developer console → Distribution → **Sharing**), so the app must
  work on a *fresh* site with clear setup steps (`docs/JUDGES.md`) and a **one-click sample-data seeder**.
- Judged 20% each on: technological implementation (real, non-trivial, not one hard-coded path), design, potential
  impact, innovation, presentation.
- Bonus targets: **Best Rovo agent** (`rovo:agent` + reusable `action` + `rovo:skill`), **Best app with Atlassian MCP**
  (`rovo:mcp` + an open-source `skill.md`). Stretch: **Teamwork Graph**. Skip Marketplace.

## Repo layout (monorepo at `~/Desktop/safeshift`)
```
safeshift/
├─ safeshift-app/            # ORIGINAL Pulse mockup (Vite + React 19 + TS + Tailwind 4 + shadcn). Reference only — do not edit.
├─ prompts/                  # these prompt files
├─ forge-app/                # THE Forge app (created in prompt 02)
│  ├─ manifest.yml
│  ├─ package.json           # backend deps: @forge/api @forge/resolver @forge/kvs @forge/events @forge/llm
│  ├─ tsconfig.json
│  ├─ src/
│  │  ├─ index.ts            # re-exports every handler named in manifest.yml
│  │  ├─ resolvers/          # UI resolvers (invoke) — one file per area
│  │  ├─ actions/            # Rovo actions / MCP tools (thin wrappers over services)
│  │  ├─ services/           # the real logic: notes, detect, incidents, handover, patterns, trends, seed
│  │  ├─ lib/                # jira.ts, confluence.ts, jsm.ts, kvs.ts, llm.ts, adf.ts, config.ts, errors.ts
│  │  ├─ triggers/           # issueEvent.ts (Jira events), patternScan.ts (scheduledTrigger)
│  │  ├─ consumers/          # jobWorker.ts (async events queue consumer: seed, unseed, handover, patternScan)
│  │  └─ shared/types.ts     # DTOs shared by backend + UI (copied from safeshift-app/src/data/types.ts and extended)
│  ├─ static/safeshift/      # the Pulse UI, copied from safeshift-app and wired to Forge (Custom UI resource)
│  │  └─ dist/               # build output → manifest resource path `static/safeshift/dist`
│  ├─ rovo/agent-prompt.md   # Rovo agent prompt (referenced as a resource)
│  ├─ skills/                # rovo:skill folders, each with SKILL.md
│  └─ mcp-skill/safeshift/SKILL.md   # open-source skill.md for third-party agents (MCP bonus)
└─ docs/                     # JUDGES.md, DEVPOST.md, VIDEO_SCRIPT.md, ARCHITECTURE.md
```

## Architecture rules (keep these consistent)
- **One brain, three faces.** All logic lives in `src/services/*`. The UI (resolvers), the Rovo agent (actions) and the
  MCP server (same actions) are thin wrappers. Never duplicate logic in a resolver or action.
- **AI with a safety net.** Use the **Forge LLMs API** (`@forge/llm`, `llm` module, Claude family) for classification
  and writing, *always* behind a deterministic fallback (keyword rules + templates) so the app still works when the
  LLM is unavailable, slow, or not approved. Pick the model at runtime with `list()` (prefer an active "sonnet" class,
  fall back to "haiku"); never hard-code a single model id.
- **Long work goes async.** UI resolvers must return in < 25 s. Handover generation runs in an **async events queue
  consumer** (`@forge/events`, `consumer` module, `timeoutSeconds` up to 900) and writes progress to KVS; the UI polls.
- **Storage.** Jira issues are the source of truth for notes/tasks/incidents. Structured fields live in an **issue
  entity property** `safeshift` (indexed for JQL with `jira:entityProperty`), plus labels (`ss-note`, `ss-task`,
  `ss-incident`, `ward-b`, `shift-night`). App state (config, patterns, approvals, handover jobs, read receipts)
  lives in **Forge KVS** (`@forge/kvs`, scope `storage:app`).
- **Products.** Jira is the **required** product; Confluence is **optional** (`app.compatibility`). JSM is reached
  through the Jira REST API (`/rest/servicedeskapi/...`). If Confluence is not connected, the handover is still shown
  in-app and saved to KVS (graceful fallback). If JSM isn't set up, incidents fall back to Jira issues.
- **Human in the loop.** The agent can *suggest* incidents and patterns, but only a person sends an incident and only
  the safety lead approves a pattern. Write this into the agent prompt and UI copy.
- **Minimal scopes.** Add a scope only when a call needs it; `forge lint` tells you what's missing. Prefer
  `api.asUser()` for user-initiated reads/writes (respects permissions); `api.asApp()` only for triggers/seeding.
- **Design.** Keep the **Pulse** look exactly: near-black `#06070B` base, electric mint `#2DF5B9`, mint→violet
  agent gradient for anything AI-made, Geist + Geist Mono bundled, severity always shown as colour + word + icon.
  Reuse the existing shadcn components and screens; do not redesign.

## Never
- Never commit secrets, API tokens, `.env`, or `~/.local/share/Atlassian/Forge/credentials.json`.
- Never paste an API token into the chat. Log in with `forge login` in your own terminal.
- Never add real patient data or identifiers. Beds + initials only.
- Never widen scopes "just in case", or add external `fetch` egress unless a prompt says so (the app needs none).
- Never break `pnpm build` in `static/safeshift` or `forge lint` in `forge-app`. Run both before every commit.
