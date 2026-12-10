# Prompt 12 — Rovo MCP server (`rovo:mcp`) + an open-source skill.md for third-party agents

> Run `/clear` in Claude Code (opened in `~/Desktop/safeshift`), then paste this prompt.

---

Read `prompts/PROJECT_CONTEXT.md`, `prompts/REFERENCES.md` (rovo:mcp row — Preview, external exposure off by default,
`app.rovo` required from 5 Jan 2027), `forge-app/manifest.yml` (actions from prompt 09) and `src/actions/*`. Confirm
the `rovo:mcp` manifest shape with the Forge MCP docs.

## Goal
Expose SafeShift's capabilities as **MCP tools** through Atlassian's MCP server using the **`rovo:mcp`** module, so
custom agents in **Rovo Studio** and **third-party MCP clients** (Claude Code, Cursor, etc.) can call
`get_ward_safety_trends`, `get_handover` and `create_incident` (plus `get_shift_notes` and `list_safety_patterns`).
Ship an **open-source `SKILL.md`** that teaches any agent how to use these tools safely. This targets the **Best app
with Atlassian MCP** bonus.

## Context
- The actions already exist (snake_case keys) and are used by the Rovo agent. MCP tools are just a list of action keys.
- External MCP endpoint per app: `https://mcp.atlassian.com/forge/<appId-uuid>` (the UUID after
  `ari:cloud:ecosystem::app/` in `manifest.yml`). A **site/org admin must enable** the app's tools in
  admin.atlassian.com → Apps → Sites → *site* → Connected apps → SafeShift → app details.

## Steps
1. **Harden the tool-facing actions** for callers that may not show a confirmation UI:
   - `create_incident`: add input `confirmed` (boolean, optional). If not `true` → **dry run**: return the pre-filled
     incident (`incidents.prefill`) with `summary: "Preview only — call again with confirmed=true after the nurse
     agrees."`. Only `confirmed: true` creates the request. Update the agent prompt + `incident-triage` skill to use
     this two-step pattern too.
   - Tighten every tool's `description` for outside agents: what it returns, units ("counts in the last N days"),
     that patient data is bed + initials only, and the sample-data note.
   - Validate inputs strictly (`ward` must be one of the configured wards — return the valid list on error; `days`
     1–90; keys by regex). Return errors as `{ error: { code, message, validValues? } }`, never stack traces.
2. **Manifest:**
   ```yaml
   rovo:mcp:
     - key: safeshift-mcp
       name: SafeShift MCP            # ≤ 30 chars
       tools:
         - get_ward_safety_trends
         - get_handover
         - create_incident
         - get_shift_notes
         - list_safety_patterns
   ```
   `app.rovo` (tag/description/keywords) is already there from prompt 09 — keep it.
3. **Open-source skill** in `forge-app/mcp-skill/safeshift/` (this folder becomes its own public repo later):
   - `SKILL.md` (Agent Skills format):
     ```md
     ---
     name: safeshift
     description: Use SafeShift's MCP tools to read ward safety trends, fetch the latest nursing shift handover, and file patient-safety incidents in Jira Service Management. Use when a user asks about falls, medication errors or near misses on a hospital ward, or wants the handover.
     license: Apache-2.0
     compatibility: Requires the SafeShift Forge app installed on an Atlassian Cloud site with its MCP tools enabled by an admin.
     ---
     ```
     Body: what SafeShift is (2 lines); **Connect** (endpoint `https://mcp.atlassian.com/forge/<APP_ID>`, OAuth consent,
     admin must enable tools; note that Atlassian may group tools under a discovery tool such as
     `discover_safeshft_…`); **Tools** table (name, when to use, key inputs, what comes back); **Workflows**:
     (a) "What's happening on Ward B?" → `get_ward_safety_trends` then explain hotspots; (b) "Give me last night's
     handover" → `get_handover`; (c) "Report this fall" → `get_shift_notes` → `create_incident` dry run → show →
     user confirms → `create_incident` with `confirmed=true`; **Safety rules** (beds + initials only, never repeat
     names/DOB a user types, no clinical advice, never file without explicit confirmation, say when data is sample);
     **Errors** (not configured, no permission, ward not found → list valid wards).
   - `README.md` (install the skill in Claude Code / Cursor / others: copy the folder into the agent's skills
     directory; configure the remote MCP server URL), `LICENSE` (Apache-2.0), `examples/` with 3 example
     conversations.
4. **Deploy** (`npm run deploy`, `forge install --upgrade`).
5. **Test inside Rovo Studio:** create a custom agent (Rovo → Studio → Create agent) and add the SafeShift MCP tools;
   ask "What are the falls trends on Ward B for the last 30 days?".
6. **Test from an external client (Claude Code itself):** I enable the tools in admin.atlassian.com (tell me the exact
   clicks). Then I run, in my own terminal:
   ```bash
   claude mcp add --transport http --scope user safeshift https://mcp.atlassian.com/forge/<APP_ID_UUID>
   ```
   (user scope, so the OAuth tokens never land in the repo). Restart Claude Code, run `/mcp` → safeshift →
   authenticate, complete the OAuth consent in the browser (choose the demo site), and ask: "Use SafeShift
   to get the handover for Ward B". Record the result in `docs/DEV_NOTES.md` (it's a great 15-second video moment).
   If the external client can't connect (Preview), note it and use the Rovo Studio agent for the video instead.
7. **Publish the skill repo (I'll do this myself):** tell me the commands to create a **public GitHub repo**
   `safeshift-skill` from `forge-app/mcp-skill/safeshift` (`git init`, `gh repo create … --public --source . --push`
   or via the GitHub website). Put the repo URL in `docs/DEV_NOTES.md` and the forge-app README.
8. Add a section "MCP" to `docs/ARCHITECTURE.md` (diagram: client → mcp.atlassian.com → Forge actions → services →
   Jira/JSM/Confluence). Commit: `Step 12: rovo:mcp server + open-source SafeShift skill`.

## Acceptance checks
- `forge lint` passes with the `rovo:mcp` module; deploy succeeds.
- In admin.atlassian.com → Connected apps → SafeShift, the 5 tools are listed and can be enabled.
- A Rovo Studio custom agent can call `get_ward_safety_trends` and gets real counts.
- An external MCP client (Claude Code) connects via OAuth and `get_handover` returns the latest handover with its
  Confluence link; `create_incident` without `confirmed` returns a preview and creates **nothing**; with
  `confirmed: true` it creates exactly one request.
- `mcp-skill/safeshift/SKILL.md` frontmatter is valid (name matches folder, description < 1024 chars) and the repo is public.

## Don't
- Don't expose more tools than needed (no delete/approve tools).
- Don't hard-code the site URL or app id in the skill — use placeholders and explain how to find them.
- Don't commit OAuth tokens that MCP clients store locally.
