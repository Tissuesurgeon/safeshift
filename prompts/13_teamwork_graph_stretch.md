# Prompt 13 — (Stretch) Teamwork Graph: real "day team" and "share with" from the graph

> **Only do this if you're on schedule on Mon 14 Dec / Tue 15 Dec.** Time-box: **one day**. Work on a git branch so
> you can drop it: `git switch -c stretch/teamwork-graph`. If it isn't working after ~3 hours, stop, switch back to
> `main`, and move on to prompt 14. Feature freeze is **Wed 16 Dec 23:59**.

> Run `/clear` in Claude Code (opened in `~/Desktop/safeshift`), then paste this prompt.

---

Read `prompts/PROJECT_CONTEXT.md`, `prompts/REFERENCES.md` (Teamwork Graph row — **Preview**, curated queries only for
new apps, missing scopes return *empty results, not errors*), then the Teamwork Graph docs via the Forge MCP server:
curated queries list, `requestTeamworkGraph` (bridge and `@forge/api` `asUser()`), and the `read:graph:*` scopes page.

## Goal
Consume the **Teamwork Graph API** (qualifies for the *Best apps with Teamwork Graph integration* bonus: "consumes data
from the Teamwork Graph API"):
1. **Day team read receipts**: on the *Handover sent* screen, the expected readers come from the **Atlassian Team
   linked to the ward's Jira space** (curated `atlassianTeamsBySpace` → `atlassianTeamMembers`) instead of the static
   staff list.
2. **Share with**: the learning summary's "share with" avatars = members of the team linked to the Confluence handover
   space.
3. A small "Context from Teamwork Graph" chip (agent gradient) wherever graph data is shown, so judges can see it.

## Context
- Read receipts come from KVS `read:*` (prompt 08); expected readers come from config staff today.
- Calls always run **as the current user** (Teamwork Graph can't be called as the app) — so do it from the UI with
  `requestTeamworkGraph` from `@forge/bridge` or a resolver with `api.asUser().requestTeamworkGraph(...)`.

## Steps
1. **Setup data on the demo site (manual, tell me the clicks):** create an Atlassian Team "Ward B day team" with 3–4
   test users (or just me), and link it to the ward Jira space and the Confluence handover space (Team profile →
   linked spaces / Jira project → team). Note what you did in `docs/DEV_NOTES.md` and add these steps to `docs/JUDGES.md`
   as *optional*.
2. **Scopes:** add exactly the `read:graph:*` scopes the two curated queries need (team, user, and the Jira/Confluence
   space object types — check the scopes page for the exact names). Deploy + `forge install --upgrade`, and in
   admin.atlassian.com make sure the scopes are granted.
3. **Service** `static/safeshift/src/api/teamworkGraph.ts` (frontend, current user):
   - Build the space ARIs (Jira project ARI from `cloudId` + project id; Confluence space ARI from `cloudId` + space id —
     confirm formats in the docs).
   - `getTeamForSpace(spaceAri)` → `atlassianTeamsBySpace(spaceAri, first: 5)`; `getTeamMembers(teamAri)` →
     `atlassianTeamMembers(teamAri, first: 25)`; return `{ name, accountId, avatarUrl? }`. Handle `errors[]`, empty
     `data`, and timeouts. Cache 10 min in memory.
4. **Use it:**
   - `PublishedScreen`: expected readers = team members (fallback: config staff, with a muted "From SafeShift
     settings" label); read state from `handover.reads`.
   - `LearningSummary`: "Share with" avatars from the handover space's team.
   - Chip "Context from Teamwork Graph" with a Tooltip explaining what was looked up.
5. **Fallback is mandatory:** if scopes aren't granted or the team isn't linked, everything still works with the old
   source and no error toasts — just the fallback label.
6. Add a "Teamwork Graph" section to `docs/ARCHITECTURE.md` and a short paragraph for Devpost (prompt 16).
7. Merge to main only if all checks pass: `git switch main && git merge stretch/teamwork-graph`. Commit message:
   `Step 13: Teamwork Graph day team + share with`.

## Acceptance checks
- With the team linked: Handover sent shows the team's members as expected readers with the graph chip; my "I've read"
  ticks me off.
- Remove the team link (or the scope) → the screen falls back to settings staff with no errors.
- `forge lint`, typechecks, builds pass.

## Don't
- Don't use raw Cypher (`cypherQuery` isn't available to new apps). Use curated queries only (persisted queries are
  out of scope for this time box).
- Don't block the handover flow on the graph — it's decoration with a fallback.
- Don't go past the time box. Skipping this costs nothing on the main prize.
