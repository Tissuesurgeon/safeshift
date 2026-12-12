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

## Forge app
- Developer Space: `SafeShift` (created 10 Dec via `forge developer-spaces create`)
- App id: `ari:cloud:ecosystem::app/bb28fe86-16ae-4d46-bad7-eebcfbb7d8c6`
- Development env installed on the demo site in **Jira** and **Confluence** (10 Dec)
  - Global page: https://one-atlas-savx.atlassian.net/jira/apps/bb28fe86-16ae-4d46-bad7-eebcfbb7d8c6/52898335-f443-4a03-bddc-73dd119e7871
  - Admin page: https://one-atlas-savx.atlassian.net/jira/settings/apps/bb28fe86-16ae-4d46-bad7-eebcfbb7d8c6/52898335-f443-4a03-bddc-73dd119e7871
- Gotcha: backend `tsconfig.json` must NOT set `noEmit` (Forge's ts-loader needs emit); `npm run typecheck` passes `--noEmit`.

## MCP (Step 12)

- `rovo:mcp` module `safeshift-mcp` ("SafeShift MCP") exposes 5 tools: get_ward_safety_trends, get_handover, create_incident (two-step: preview unless `confirmed: true`), get_shift_notes, list_safety_patterns.
- Endpoint: https://mcp.atlassian.com/forge/bb28fe86-16ae-4d46-bad7-eebcfbb7d8c6
- Enable (admin): admin.atlassian.com → Apps → Sites → one-atlas-savx → Connected apps → SafeShift → app details → enable MCP tools.
- Connect Claude Code (user scope, tokens stay out of the repo): `claude mcp add --transport http --scope user safeshift https://mcp.atlassian.com/forge/bb28fe86-16ae-4d46-bad7-eebcfbb7d8c6`, then `/mcp` → safeshift → Authenticate.
- External client test result: _pending (needs the admin toggle + OAuth in the browser)._
- Open-source skill: `forge-app/mcp-skill/safeshift/` → public repo `safeshift-skill`: _URL pending._

## Fresh install (10 Dec)

- Uninstalled installation 6fbc4802 and reinstalled the development app (Jira + Confluence): new installation `c041af29-c5b6-48f5-afa1-889a2e8f3b5e`. App storage (setup, patterns, handovers) starts empty. Module URLs are unchanged.
- `forge uninstall -i <installationId> -e development --non-interactive`, then `forge install -s one-atlas-savx.atlassian.net -p Jira|Confluence -e development --confirm-scopes --non-interactive`.

## Production (12 Dec)

- Pre-flight green (49 tests, typechecks, UI build, `forge lint`); tagged `v1.0-rc1`. No `licensing` block in the manifest.
- `forge deploy -e production`: version 2.0.0. Installed on one-atlas-savx in Jira + Confluence: installation `b2bec81e-ee5a-4607-867f-a42a2749e62e`.
  - Global page: https://one-atlas-savx.atlassian.net/jira/apps/bb28fe86-16ae-4d46-bad7-eebcfbb7d8c6/dcc25648-c4dc-4fac-bba6-55ac2c1f8116
  - Admin page: https://one-atlas-savx.atlassian.net/jira/settings/apps/bb28fe86-16ae-4d46-bad7-eebcfbb7d8c6/dcc25648-c4dc-4fac-bba6-55ac2c1f8116
- Development is still installed on the same site, so the Apps menu shows "SafeShift" and "SafeShift (development)". Production storage starts empty: run setup + Load sample ward on the production page.
- Distribution: **Sharing** (Jira + Confluence), set 12 Dec.
- Install link: https://developer.atlassian.com/console/install/bb28fe86-16ae-4d46-bad7-eebcfbb7d8c6?signature=AYABeP4eRc0Z8BWsAivoVM3f72EAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBgfg8jA7ZJSIpc1hcnEDCyQAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDPlUQ7GCSFTg%2F2tgSAIBEIA7CA5wHHW3ie2X%2FsnuSpfRaWOYknKa3hiFZbS3eIkWOkrkoHbLSkrPtrEhDx7UXqeMt0NZYZbkZFB0lz8AB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHXOgUTo%2FUPMf0sp2h5DBX8AAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMTRmn8V5ohtildJRJAgEQgDunvqV9Pp3zPDGTnFzMRxb2vaYy6iUiYrQ62GCRf9Fkj9UYBmx4ple4mAI4dsVKAsxQx3KQInpu9QYa3wAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAVsqrr%2BIRddN3fX%2BgU4gg34AAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwNoRyYJmU4jc61QuACARCAO0v6vJQBZMLPEaRaYK3SXh2%2F%2FGRK6GZFqHxWn5dwYPuXRIpt4yoIPZ9DPeZvo9QHFGCBSfh2DOxbDp5%2FAgAAAAAMAAAQAAAAAAAAAAAAAAAAAKRY2MFBEcqeN9GDVomQaij%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADJgfAoSJ39aKLhW9HvPx6rX%2F2yhtaCjebOUy2hhA%2F0fH%2FayIj0SoRapQ5wC1%2BQ6iDTgTmug6A0J6MZXUy0Htic0I%2FU%3D&product=jira&product=confluence
