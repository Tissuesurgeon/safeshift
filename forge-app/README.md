# SafeShift — Forge app

Backend (npm, TypeScript) in `src/`; Pulse UI (pnpm, Vite + React) in `static/safeshift/`.

## Everyday commands

| Task | Command |
|---|---|
| Real deploy (builds UI first) | `npm run deploy` |
| Typecheck backend | `npm run typecheck` |
| Lint manifest | `forge lint` |
| Logs | `forge logs -e development` |
| Install / upgrade on the demo site | `forge install -d -p Jira` · after scope changes: `forge install -d --upgrade` |

## Hot reload loop

```bash
pnpm --dir static/safeshift dev   # Vite on :5173 (strictPort)
forge tunnel                      # serves the UI from :5173 and runs resolvers locally with live logs
```

Open SafeShift in Jira; edits to the UI reload through the tunnel. If Vite's HMR websocket can't connect through the
tunnel, refresh the page. Outside Jira (`http://localhost:5173`) the app runs standalone on sample data.

- Manifest changes need `forge deploy`. Scope changes also need `forge install --upgrade`.
- The UI `dist/` is git-ignored: always build before deploying (`npm run deploy` does it).
- PATH: make sure `forge --version` prints the Atlassian CLI, not Foundry.

## Rovo agent, skills and MCP

- Rovo agent **SafeShift** (`rovo:agent`), 9 actions in `src/actions/`, 3 skills in `skills/`, prompt in `rovo/agent-prompt.md`.
- MCP tools via `rovo:mcp` (5 of the actions). See `docs/ARCHITECTURE.md` → MCP.
- Open-source skill for third-party agents: `mcp-skill/safeshift/` (published separately as `safeshift-skill`).
