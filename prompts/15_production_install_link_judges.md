# Prompt 15 — Production deploy, the judges' install link, and JUDGES.md

> Run `/clear` in Claude Code (opened in `~/Desktop/safeshift`), then paste this prompt. Planned for **Thu 17 – Fri 18 Dec** (after feature freeze).

---

Read `prompts/PROJECT_CONTEXT.md`, `prompts/REFERENCES.md` (Distribution section), `docs/ARCHITECTURE.md`,
`docs/TEST_PLAN.md`, `forge-app/manifest.yml`. Confirm current steps in the Forge docs:
https://developer.atlassian.com/platform/forge/distribute-your-apps/#start-sharing-your-app

## Goal
SafeShift deployed to the **production** environment, shared with **"Sharing"** distribution (so judges outside my
organisation can install it), tested end-to-end on a **second, clean site** using only the install link and
`docs/JUDGES.md`.

## Steps
1. **Pre-flight:** `npm test`, typechecks, `pnpm build`, `forge lint` all green; `git status` clean; tag
   `v1.0-rc1`. Make sure the manifest has **no `licensing`** block (licensed apps can't be shared by link).
2. **Production deploy** (I run these; explain each):
   ```bash
   cd ~/Desktop/safeshift/forge-app
   npm run build:ui
   forge deploy --environment production
   forge install --environment production --site <my-demo-site>.atlassian.net   # Jira first
   forge install --environment production --site <my-demo-site>.atlassian.net --product confluence  # check flag in --help
   ```
   The app title loses the "(development)" suffix in production. Re-run setup + seeder on production (each
   environment has its own storage).
3. **Distribution (I do this in the browser — give me exact clicks):** developer console
   (https://developer.atlassian.com/console/myapps/) → SafeShift → **Distribution** → Distribution controls → **Edit** →
   choose **Sharing** (NOT "Sharing within organization" — judges are outside my org) → fill app details (name,
   short description, vendor = my name, privacy & support contact = my email, a simple privacy statement: "SafeShift
   stores app settings and pattern data in Forge storage on Atlassian infrastructure. It processes only data in your
   site. Use sample data; do not enter patient identifiers.") → select **Jira** and **Confluence** → Save → **copy the
   installation link**. Save it in `docs/DEV_NOTES.md` and `docs/JUDGES.md`.
4. **Second clean site test:** create (or use) a different site where I'm admin — e.g. a free developer site from
   http://go.atlassian.com/cloud-dev (one demo site per developer, so this one may lack Rovo — good for testing
   fallbacks). Open the install link **in a private window logged in as the admin of that site**, install on Jira and
   connect Confluence, then follow `docs/JUDGES.md` word for word. Fix the doc (not the site) wherever I had to guess.
5. **Write `docs/JUDGES.md`** (plain English, numbered, screenshots in `docs/img/` taken from production):
   1. **What SafeShift is** (3 lines) + "All data is made up: beds and initials only."
   2. **Requirements:** site admin; Jira (required) + Confluence (recommended); Jira Service Management (optional —
      otherwise incidents are Jira issues); Rovo for the agent (Rovo Chat isn't available on some free developer
      sites — Forge demo sites from `forge site provision` include it); approve the AI (Forge LLM) permission at install.
   3. **Install:** open the link → choose site → Jira → Install; then connect Confluence (install screen or
      admin.atlassian.com → Apps → Sites → *site* → Connected apps → SafeShift → connect Confluence).
   4. **Set up in 2 minutes:** Jira → **Apps → SafeShift** (first-run setup) or **Jira settings → Apps → SafeShift
      setup**. If no Jira project exists, create one named *SafeShift Ward* (any template). If you want JSM incidents,
      create a service project from the *General service management* (or IT) template and pick a request type with
      only summary + description required. Pick a Confluence space. Click **Make me a safety lead**. Click **Load
      sample ward** (≈ 1 minute).
   5. **5-minute guided tour** matching the demo video (overview → review notes → report in one tap → write handover
      → publish → open Confluence page → I've read → Safety lead → approve pattern → write handover again to see the
      alert) with what to look for at each step.
   6. **Try the Rovo agent:** Rovo Chat → choose **SafeShift** → the 4 conversation starters + "Report the fall in Bed 07".
   7. **Try the MCP tools:** admin.atlassian.com → Connected apps → SafeShift → enable tools; Rovo Studio custom agent
      or external client at `https://mcp.atlassian.com/forge/<APP_ID>`; link to the public skill repo.
   8. **Reset:** setup → **Remove sample data**, then **Load sample ward** again.
   9. **Troubleshooting:** app not in Apps menu (wait 1–2 min, refresh); Confluence ✗ in setup (connect it in Connected
      apps); JSM request fails (use "Log incidents as Jira issues"); no Rovo Chat (site plan — the rest of the app works);
      AI unavailable (rules + templates take over, labels say so); scheduled pattern scan (use **Run scan now**).
   10. **Privacy & safety:** sample data only, no egress, human approval for incidents and alerts.
6. Also add `docs/HOW_IT_USES_FORGE.md` — the "how it meets the Forge requirement" text (used in Devpost): modules
   list (`jira:globalPage`, `jira:adminPage`, `jira:issuePanel`, `jira:entityProperty`, `trigger`,
   `scheduledTrigger`, `consumer`, `llm`, `rovo:agent`, `action` ×9, `rovo:skill` ×3, `rovo:mcp`), APIs (Jira, JSM,
   Confluence REST via `@forge/api`, `@forge/bridge`, `@forge/kvs`, `@forge/events`, `@forge/llm`, Teamwork Graph if
   done), and that everything runs on Atlassian infrastructure with no external egress.
7. Commit: `Step 15: production, sharing link, JUDGES.md`. Tag `v1.0`.

## Acceptance checks
- Production app visible on my demo site **without** "(development)".
- Distribution status = **Sharing**; the link opens the install screen listing SafeShift's permissions.
- On the second site, using only the link + JUDGES.md: install → setup → seed → full tour works; time it (< 5 min).
- JUDGES.md has the link, numbered steps, troubleshooting, and screenshots; HOW_IT_USES_FORGE.md complete.

## Don't
- Don't choose "Sharing within organization". Don't add licensing. Don't change features now — fix only.
- Don't deploy untested code to production after you've shared the link; if you must fix something, re-run
  TEST_PLAN on development first, then `forge deploy -e production` (minor versions update installs automatically;
  scope changes need admins to approve an upgrade — avoid scope changes after sharing).
