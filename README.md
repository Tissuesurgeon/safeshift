# SafeShift

**Ward safety for the night shift.** SafeShift is an Atlassian Forge app that turns nurses' shift notes into one-tap incident reports, writes the handover in Confluence, and brings safety patterns back to the next shift. It also works through a Rovo agent and MCP tools.

Built for **Atlassian Codegeist 2026** in the *Apps for Specialized Industries* category (healthcare).

> **All data is made up.** SafeShift uses bed numbers and initials only, never real patient identifiers.

## The loop

1. **Shift notes** are Jira issues in a normal Jira project.
2. SafeShift **flags possible incidents** (falls, medication errors, near misses) and highlights the exact words in the note.
3. The nurse **reports it in one tap** with a prefilled form, in Jira Service Management or as a Jira issue.
4. SafeShift **drafts the handover** and the nurse **publishes it to Confluence**.
5. An hourly scan **finds patterns**, for example "4 falls on Ward B at night in 14 days".
6. After a **safety lead approves** a pattern, it appears as an alert in the next handover for that ward and shift.

People stay in control at every step: SafeShift only flags and drafts. Nurses send reports and publish handovers, and only safety leads can approve alerts.

## Try it

- **Judges:** follow [`docs/JUDGES.md`](docs/JUDGES.md). It has the install link, a 2-minute setup with one-click sample data, and a 5-minute guided tour.
- **Rovo agent:** in Rovo Chat, choose **SafeShift** and try *"Summarise last night on Ward B"*.
- **MCP tools:** `https://mcp.atlassian.com/forge/bb28fe86-16ae-4d46-bad7-eebcfbb7d8c6`. The open-source agent skill is in [`forge-app/mcp-skill/safeshift`](forge-app/mcp-skill/safeshift).

## How it's built

**One brain, three faces.** All logic lives in `forge-app/src/services`. The Custom UI (through resolvers), the Rovo agent (through 9 actions and 3 skills) and the MCP server all call the same services.

- **Forge modules:** `jira:globalPage`, `jira:adminPage`, `jira:issuePanel`, `jira:entityProperty`, `trigger`, `scheduledTrigger`, `consumer`, `llm`, `rovo:agent`, `action` ×9, `rovo:skill` ×3, `rovo:mcp`.
- **AI with a safety net:** Forge LLM (Claude) for detection and writing. If it's unavailable, rules and templates take over, and the UI says so.
- **No egress:** everything runs on Atlassian infrastructure, using 10 minimal scopes.
- **UI:** React, Vite, Tailwind and shadcn/ui ("Pulse" design).

More detail:
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md): diagram, data model, permissions
- [`docs/HOW_IT_USES_FORGE.md`](docs/HOW_IT_USES_FORGE.md): modules and APIs
- [`docs/TEST_PLAN.md`](docs/TEST_PLAN.md): test results

## Repo layout

```
forge-app/                 The Forge app: manifest.yml, src/ (services, resolvers, actions, consumers)
forge-app/static/safeshift Custom UI (React + Vite, pnpm)
forge-app/mcp-skill/       Open-source SafeShift skill for MCP agents (Apache 2.0)
docs/                      Judges' guide, architecture, test plan
safeshift-app/             Original UI mockup (reference only)
prompts/                   The step-by-step build prompts used with Claude Code
```

## Develop

```bash
cd forge-app
npm install && (cd static/safeshift && pnpm install)
npm test                   # unit tests
npm run build:ui           # build the Custom UI
forge deploy && forge install
```

The UI also runs on its own with mock data: `cd forge-app/static/safeshift && pnpm dev`.
