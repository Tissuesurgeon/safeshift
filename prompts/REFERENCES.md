# References (checked 26 Nov 2026)

These are the official Atlassian docs the prompts are based on. Forge changes fast: if Claude Code or the Forge CLI
disagrees with a prompt, **trust the current docs and `forge lint`**, and ask Claude Code to check them through the Forge MCP server.

## Hackathon
- Codegeist 2026 overview: https://codegeist2026.devpost.com/
- Official rules (requirements, judging, bonus prize definitions): https://codegeist2026.devpost.com/rules
- Resources (dev site setup, `forge site provision`): https://codegeist2026.devpost.com/resources

## Setup and CLI
- Getting started (Node 22.x / 24.x LTS, `npm install -g @forge/cli`, scoped API token, `forge login`): https://developer.atlassian.com/platform/forge/getting-started/
- Provision a demo development site (Jira, Confluence, JSM, **Rovo**; 90 days; `forge install --demo-site`): https://developer.atlassian.com/platform/forge/provision-a-demo-development-site/
- `forge site provision`: https://developer.atlassian.com/platform/forge/cli-reference/site-provision/
- Tunneling (incl. Custom UI dev server via `resources[].tunnel.port`): https://developer.atlassian.com/platform/forge/tunneling/
- AI development toolkit / Forge AI plugin (Forge MCP server + skills for Cursor): https://developer.atlassian.com/platform/forge/ai-development-toolkit/ · https://developer.atlassian.com/platform/forge/ai-development-toolkit/forge-ai-plugin/
- `forge skills install`: https://developer.atlassian.com/platform/forge/cli-reference/skills-install/
- Forge skills repo: https://github.com/atlassian/forge-skills

## Manifest
- Manifest overview (`app`, `runtime` nodejs24.x/22.x/20.x, `memoryMB`, `app.rovo` metadata, 200 KB manifest limit): https://developer.atlassian.com/platform/forge/manifest-reference/
- Permissions (scopes, `content.styles: unsafe-inline`, external fetch, CSP): https://developer.atlassian.com/platform/forge/manifest-reference/permissions/
- Resources (`key` ≤ 23 chars, Custom UI `path` with `index.html`, `entry`): https://developer.atlassian.com/platform/forge/manifest-reference/resources/
- App compatibility (Jira required + Confluence optional; must be decided **before** first deploy with installs): https://developer.atlassian.com/platform/forge/app-compatibility/
- Build an app compatible with Confluence and Jira: https://developer.atlassian.com/platform/forge/build-an-app-compatible-with-confluence-and-jira/

## Modules used
- `jira:globalPage` (one per app; `layout: blank` for full custom UI; optional `pages`): https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-global-page/
- `jira:adminPage`: https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-admin-page/
- `jira:issuePanel`: https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-issue-panel/
- `jira:entityProperty` (index issue properties for JQL with `searchAlias`): https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-entity-property/
- `trigger` + Jira events (`avi:jira:created:issue`, `avi:jira:updated:issue`): https://developer.atlassian.com/platform/forge/events-reference/jira/
- `scheduledTrigger` (fiveMinute/hour/day/week, max 5 per app, no user context, `timeoutSeconds` ≤ 900): https://developer.atlassian.com/platform/forge/manifest-reference/modules/scheduled-trigger/
- Async events API (`@forge/events` 2.x `Queue`, body wrapper, consumers up to 900 s): https://developer.atlassian.com/platform/forge/runtime-reference/async-events-api/
- `rovo:agent` (prompt as resource, `conversationStarters`, `actions`, `skills`): https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-agent/
- `action` (Rovo action; `actionVerb` GET/CREATE/UPDATE/DELETE/TRIGGER; 55 s runtime; 5 MB data): https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-action/
- `rovo:skill` (**Preview**; `source.dir` with `SKILL.md`; `dependencies.tools`): https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-skill/
- `rovo:mcp` (**Preview**; one per app; `tools` = action keys; endpoint `https://mcp.atlassian.com/forge/<appId>`): https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/
- `llm` module + Forge LLMs API (`@forge/llm`: `chat`, `stream`, `list`; Claude family): https://developer.atlassian.com/platform/forge/runtime-reference/forge-llms-api/ · https://developer.atlassian.com/platform/forge/runtime-reference/forge-llms-api-reference/ · https://developer.atlassian.com/platform/forge/manifest-reference/modules/llm/

## Runtime APIs
- Forge bridge `view` (`getContext`, `theme.enable`, `createHistory`): https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/view/
- Forge bridge `rovo.open` / `rovo.isEnabled`: https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/rovo/
- Custom UI iframe sandbox: https://developer.atlassian.com/platform/forge/custom-ui/iframe/
- Key-Value Store (`@forge/kvs`, scope `storage:app`, `beginsWith`, eventual consistency of `query`): https://developer.atlassian.com/platform/forge/runtime-reference/storage-api-basic/
- Forge SQL (not used; optional alternative): https://developer.atlassian.com/platform/forge/storage-reference/sql/
- Teamwork Graph (**Preview**; curated queries, `requestTeamworkGraph`, `read:graph:*` scopes): https://developer.atlassian.com/platform/teamwork-graph/curated-queries/ · https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/requestTeamworkGraph/ · https://developer.atlassian.com/platform/teamwork-graph/call-the-teamwork-graph-api/

## Product REST APIs
- Jira Cloud REST v3 (issues, search with JQL, entity properties, projects): https://developer.atlassian.com/cloud/jira/platform/rest/v3/intro/
- JSM Cloud REST (`POST /rest/servicedeskapi/request`, service desks, request types, scope `write:servicedesk-request`): https://developer.atlassian.com/cloud/jira/service-desk/rest/api-group-request/
- Confluence REST v2 pages (`POST /wiki/api/v2/pages`, scope `write:page:confluence`): https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/

## Limits that matter for SafeShift
- Invocation limits: UI resolvers **25 s**, actions/web triggers **55 s**, async consumers and scheduled triggers up to **900 s**; front-end invoke payload 500 KB request / 5 MB response: https://developer.atlassian.com/platform/forge/limits-invocation/
- Resource limits: 100 MB per Custom UI bundle, 5,000 files, 50 resources, CSP ≤ 2 KB per HTML file: https://developer.atlassian.com/platform/forge/limits-resource/
- Platform limits overview (consumption pricing since 1 Jan 2026): https://developer.atlassian.com/platform/forge/platform-quotas-and-limits/

## Distribution (install link for judges)
- Distribute your apps / Start sharing your app (deploy to **production**, Developer console → Distribution → **Sharing**, copy link): https://developer.atlassian.com/platform/forge/distribute-your-apps/#start-sharing-your-app

---

## Preview / uncertain features and fallbacks

| Feature | Status (26 Nov 2026) | Risk for SafeShift | Fallback built into the prompts |
|---|---|---|---|
| `rovo:skill` | **Preview** (supported, may change quickly). From **5 Jan 2027** needs `app.rovo` metadata; skill names ≤ 55 chars | Low | Add `app.rovo` now. The agent prompt also explains each action, so the agent works without skills |
| `rovo:mcp` | **Preview**. External MCP clients are **off by default**: an admin enables them per site in admin.atlassian.com → Connected apps. Needs `app.rovo` from 5 Jan 2027 | Medium | Tools also work inside Rovo Studio custom agents. JUDGES.md explains the admin toggle. Demo with a Rovo Studio agent if the external client fails |
| Forge LLMs (`@forge/llm`) | **Preview** (since Jun 2026). Adding the `llm` module is a **major version** that admins must approve. Usage is billed in credits | Medium | Deterministic keyword detection plus template handover. The app works fully without the LLM, and the UI shows "AI unavailable, using rules" |
| Rovo on free developer sites | Often **missing** (community reports Oct–Nov 2026) | High for testing | Use the **demo site** (`forge site provision`). The UI never depends on Rovo, and JUDGES.md says where Rovo is needed |
| Teamwork Graph API | **Preview** (Oct 2026). New apps must use curated or persisted queries. Missing scopes return empty results, not errors | Medium | Stretch only. Fall back to Jira project role members for the "day team" list |
| Forge Realtime | EAP | n/a | Not used. The handover progress screen polls KVS |
| Multi-product (Jira + Confluence) | GA, but the compatibility model is locked once installs exist | Low | Prompt 02 sets `compatibility` before the first deploy. If Confluence isn't connected, the handover stays in-app |
| JSM request creation | GA. Needs a JSM service desk + request type, and the user must be allowed to raise requests | Medium on judge sites | Fallback: a Jira issue labelled `ss-incident` in the ward project |
| `jira:globalPage` `pages` subnav | GA | Low | We keep our own top bar + hash routing inside the iframe, so the subnav is optional |
