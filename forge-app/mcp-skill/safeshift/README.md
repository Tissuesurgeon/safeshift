# SafeShift skill for AI agents

An [Agent Skill](https://agentskills.io) that teaches any MCP-capable agent (Claude Code, Cursor, Rovo Studio agents and others) how to use the **SafeShift** Forge app's tools safely: ward safety trends, the latest shift handover, safety patterns, and two-step incident reporting.

SafeShift is an Atlassian Forge app built for Codegeist 2026. Patients are identified by bed number and initials only.

## 1. Connect the MCP server

You need the SafeShift app installed on your Atlassian Cloud site and its MCP tools enabled by an admin:

1. admin.atlassian.com → **Apps** → **Sites** → your site → **Connected apps** → **SafeShift** → app details.
2. Enable the MCP tools.

Find the app ID: it's the UUID after `ari:cloud:ecosystem::app/` in SafeShift's `manifest.yml` (ask whoever installed it).

**Claude Code**

```bash
claude mcp add --transport http --scope user safeshift https://mcp.atlassian.com/forge/<APP_ID>
```

Then run `/mcp` → `safeshift` → **Authenticate** and complete the Atlassian consent in your browser (choose your site). `--scope user` keeps the OAuth tokens out of your project folder.

**Cursor and other clients**: add a remote (streamable HTTP) MCP server with the same URL; the client handles the OAuth flow.

## 2. Install the skill

Copy this folder into your agent's skills directory, for example:

```bash
# Claude Code (personal skills)
cp -r safeshift ~/.claude/skills/safeshift
```

Other agents: put `SKILL.md` wherever the agent loads skills or instructions from.

## 3. Try it

- "What's happening on Ward B this month?"
- "Give me last night's handover for Ward B."
- "Report the fall in Bed 07." (the agent previews first and only files after you say yes)

See [`examples/`](examples/) for full conversations.

## Safety

- Beds + initials only; the agent won't repeat names or dates of birth.
- No clinical advice.
- `create_incident` is two-step: a preview first, and a real report only with `confirmed: true` after the user agrees.
- Patterns can only be approved by a safety lead inside the SafeShift app.

## License

Apache-2.0. See [LICENSE](LICENSE).
