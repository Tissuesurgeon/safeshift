# SafeShift: dev notes

No tokens or secrets in this file.

## Environment (set up Thu 10 Dec 2026)
- Node: v24.24.0 (nvm default), npm 11.21.3, pnpm 11.1.3
- Forge CLI: @forge/cli 16.1.0 (`~/.nvm/versions/node/v24.24.0/bin/forge`)
  - PATH note: Foundry's `forge` lives in `~/.foundry/bin` (later on PATH). Fresh shells resolve the Atlassian CLI first.
    A shell or Claude Code session started before Node 24 was installed may still resolve Foundry. Restart it.
- Forge usage analytics: off
- Forge skills for Claude Code: 7 skills in `.claude/skills/`; MCP servers `forge` + `ads-mcp` in `.mcp.json`
- `forge whoami`: Richard Karikari Frimpong

## Demo site
- URL: https://one-atlas-savx.atlassian.net (site name `one-atlas-savx`)
- Expires: 2027-03-10 (demo sites last 90 days)
- Products confirmed (anonymous REST probes, 10 Dec): Jira ☑ (`/rest/api/3/serverInfo`) · Confluence ☑ (`/wiki` → login) · JSM ☑ (`/rest/servicedeskapi/info`) · Rovo Chat ☐ (not checkable without login; verify in UI by step 09)
- cloudId: 554528ba-dd0e-4df5-980c-1e9a5d51c9e9

## Mockup
- `safeshift-app/` builds with `pnpm install --frozen-lockfile && pnpm build` (Vite 8, TS 7): OK
