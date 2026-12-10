# Prompt 17 — Final pre-submission checklist (Mon 21 Dec, submit by 8:00 PM Accra)

> Run `/clear` in Claude Code (opened in `~/Desktop/safeshift`), then paste this prompt. Ask Claude Code to go through this list **with** you, verify what it can
> (files, commands), and give you a short list of what you must check by hand. Then submit on Devpost.
> Hard deadline: **Tue 22 Dec 2026, 12:00 PM PT = 8:00 PM Accra.** Aim to submit on **Mon 21 Dec**.

---

Read `prompts/PROJECT_CONTEXT.md`, `docs/*`, and the Codegeist rules page. Then produce `docs/SUBMISSION_CHECKLIST.md`
with each item below marked ✅ / ❌ / ⚠️ and a note, verifying everything you can automatically.

## App & platform
- [ ] `forge-app/manifest.yml` has `app.id`, runtime `nodejs24.x`, `compatibility` (Jira required, Confluence
      optional), `app.rovo` metadata, and **no licensing**.
- [ ] Modules present: `jira:globalPage`, `jira:adminPage`, `jira:issuePanel`, `jira:entityProperty`, `trigger`,
      `scheduledTrigger`, `consumer`, `llm`, `rovo:agent`, `action` (×9), `rovo:skill` (×3), `rovo:mcp`.
- [ ] `forge lint` clean · `npm test` green · typechecks green · `pnpm build` green.
- [ ] Latest code deployed to **production** (`forge deploy -e production` output saved) and matches git tag `v1.0`
      (or a later tag for fixes).
- [ ] Scopes are minimal and documented with reasons in `docs/ARCHITECTURE.md`.
- [ ] No `external` egress in the manifest (or each one justified).

## Judges can install and use it
- [ ] Developer console → Distribution = **Sharing** (not "within organization"); Jira + Confluence selected.
- [ ] Install link opens and installs on a **second clean site** (re-test today, after the last deploy).
- [ ] `docs/JUDGES.md`: link, requirements, numbered setup, 5-minute tour, Rovo + MCP steps, reset, troubleshooting.
- [ ] First-run setup + **Load sample ward** works on a fresh site in < 5 minutes.
- [ ] Fallbacks verified: no Confluence → in-app handover; no JSM → Jira incidents; no Rovo → app still works;
      AI unavailable → rules/templates with honest labels.

## Video
- [ ] Under **5:00** (check YouTube's displayed length).
- [ ] **Public** on YouTube; plays logged-out (open in a private window).
- [ ] Shows the app running on Atlassian (Jira/Confluence/Rovo), matches the description.
- [ ] No copyrighted music; no unneeded third-party logos; English captions.

## Devpost form
- [ ] Project name, elevator pitch, all story sections from `docs/DEVPOST.md`.
- [ ] **How it meets the Forge requirement** paragraph included.
- [ ] Category: **Apps for Specialized Industries**.
- [ ] Bonus prizes selected with write-ups: **Best Agents**, **Best app with Atlassian MCP** (+ Teamwork Graph only if shipped).
- [ ] Links: install link, YouTube URL, public skill repo (and source repo if you choose to make it public).
- [ ] Testing instructions pasted (short version of JUDGES.md).
- [ ] Screenshots / gallery images uploaded (overview, notes with flags, incident sheet, Confluence handover,
      safety lead, Rovo chat). Beds + initials only.
- [ ] Team members (just me) and eligibility confirmed (Ghana is eligible; age of majority).

## Safety, privacy, honesty
- [ ] `git grep -nE "(ATATT|api[_-]?token|password|secret)"` → nothing sensitive; no `.env` committed.
- [ ] Every screen and the Confluence page show sample data only (beds + initials, staff first name + initial).
- [ ] No claims of clinical validation; "designed to" wording.
- [ ] Human-in-the-loop clear: nurse sends incidents, safety lead approves alerts.

## Submit
- [ ] Press **Submit** on Devpost (not just "Save draft") and screenshot the confirmation.
- [ ] Don't change production after submitting unless it's a critical bug (judging runs **5 Jan – 3 Feb 2027**; keep
      the app shared and working until results ~15 Feb 2027). Your Forge **demo site expires after 90 days** —
      that's fine for judging (judges use their own sites), but note the expiry in DEV_NOTES.
- [ ] Before **5 Jan 2027**: confirm `app.rovo` metadata is present (required for `rovo:skill` / `rovo:mcp` deploys from that date) and skill names ≤ 55 chars.

## Acceptance
- `docs/SUBMISSION_CHECKLIST.md` shows all ✅ (or ⚠️ with an accepted reason), and the Devpost submission is confirmed.
