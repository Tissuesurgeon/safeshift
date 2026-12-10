# SafeShift: build it with Claude Code, one prompt at a time

This folder has everything you need to turn the SafeShift design into a real Atlassian Forge app for
**Codegeist 2026**. You paste one prompt into Claude Code at a time, check the result, commit, and move on.

**Deadline:** Tue 22 Dec 2026 at **8:00 PM Accra time** (12:00 PM Pacific). Plan to submit on **Mon 21 Dec**.

---

## What's in this folder

| File | What it's for |
|---|---|
| `00_README.md` | This guide: how to use the prompts, the timeline, and the checklist after each step |
| `PROJECT_CONTEXT.md` | The shared project brief. Every prompt asks Claude Code to read it first |
| `REFERENCES.md` | Official Atlassian docs links used for these prompts, and which features are still in "Preview" |
| `01_environment_setup.md` … `17_final_checklist.md` | The 17 prompts, in order |
| `safeshift-app.zip` | A copy of the Pulse design app (React + shadcn) that the prompts reuse |

## Before you start (one time, about 30 minutes)

1. **Put the design app in your project folder.** Your project folder is `~/Desktop/safeshift`.
   - If `~/Desktop/safeshift/safeshift-app` doesn't exist yet, unzip the copy that's in this folder:
     ```bash
     cd ~/Desktop/safeshift
     unzip prompts/safeshift-app.zip -d .
     ls safeshift-app   # you should see package.json, src/, README.md
     ```
     (If the zip unpacks into a different folder name, rename that folder to `safeshift-app`.)
2. **Start Claude Code in the whole `~/Desktop/safeshift` folder** (`cd ~/Desktop/safeshift && claude`). Don't start it in a
   sub-folder. Claude Code needs to see `prompts/`, `safeshift-app/` and later `forge-app/`. `CLAUDE.md` holds the project rules.
3. Use a strong model (`/model`).
4. You'll need an **Atlassian account** (free). Prompt 01 walks you through the rest: Node.js, the Forge CLI, logging
   in, and getting a free **demo site** with Jira, Confluence, Jira Service Management and Rovo.

## How to use each prompt

1. **Run `/clear` before each prompt.** Long chats get confused, and a fresh context keeps each step clean.
2. Open the prompt file, **copy everything**, and paste it into the chat.
3. Let Claude Code work. When it asks to run terminal commands, read them first. Anything with `forge login` or a token
   you run **yourself** (type `! forge login` in Claude Code, or use a separate terminal), and never paste a token into chat.
4. **Check the "Acceptance checks"** at the bottom of the prompt. Do them yourself in Jira or Confluence too, and don't
   just trust Claude Code saying "done".
5. If something fails, stay in the same chat and paste the error. When the step works, **commit**:
   ```bash
   cd ~/Desktop/safeshift
   git add -A && git commit -m "Step NN: <short description>"
   ```
6. Move to the next prompt in a **new** chat.

> Tip: the repo's `.mcp.json` connects Claude Code to Atlassian's **Forge MCP server** (live Forge docs), so it guesses
> much less. Check it with `/mcp`. Keep it on.
>
> PATH warning: on this machine `forge` currently resolves to **Foundry** (`~/.foundry/bin/forge`, an Ethereum tool),
> not the Atlassian Forge CLI. Prompt 01 fixes this. Always check `forge --version` shows `@forge/cli`.

## The prompts in order

| # | Prompt | What you get at the end |
|---|---|---|
| 01 | Environment setup | Node 22/24, Forge CLI, `forge login`, demo site, git repo, CLAUDE.md, Forge MCP |
| 02 | Forge app + manifest skeleton | `forge-app/` created, deployed and installed. A "SafeShift" page appears in Jira |
| 03 | Port the Pulse UI into Custom UI | The real Pulse screens running inside Jira (still sample data) |
| 04 | Data model + one-click seeder | Admin page: pick project/space/service desk, click **Load sample ward**, and get real Jira issues |
| 05 | Backend resolvers + API client | Typed backend that reads/writes notes and tasks, plus a typed `api` client in the UI |
| 06 | Overview + Notes on real data | Shift overview and Review notes screens show live Jira data, plus an issue panel |
| 07 | Incident detection + one-tap JSM incident | Flags on notes, a pre-filled incident sheet, and a real JSM request (or Jira fallback) |
| 08 | Handover → Confluence | Live "agent writing" screen backed by a real job, publishing a Confluence page |
| 09 | Rovo agent, actions, skills | "SafeShift" agent in Rovo Chat, with reusable actions and 3 skills |
| 10 | Pattern detection + approval | Scheduled trigger finds patterns. The lead approves them, and alerts appear in the next handover |
| 11 | Safety lead dashboard on real data | KPIs, pattern cards, weekly chart and heat grid all computed from Jira |
| 12 | Rovo MCP server + open-source skill.md | `rovo:mcp` exposing `get_ward_safety_trends`, `get_handover`, `create_incident` |
| 13 | Teamwork Graph *(stretch)* | "Day team" read receipts from Teamwork Graph. **Only if you're on schedule** |
| 14 | Testing + hardening | Loading, empty and error states, permissions, tests, security review |
| 15 | Production + install link + JUDGES.md | Production deploy, sharing link, tested on a second clean site |
| 16 | Devpost text + demo video script | Submission text and a shot-by-shot script under 5 minutes |
| 17 | Final checklist | Everything ticked before you press Submit |

## Timeline (compressed, re-planned Thu 10 Dec)

The original plan started Fri 27 Nov. Work actually starts **Thu 10 Dec**, so this is the 11-day version. All times are
Accra (GMT). Prompt 13 (Teamwork Graph) is **dropped**.

| Date | Prompts | Goal by end of day |
|---|---|---|
| Thu 10 Dec | 01 + 02 | Tools fixed (Atlassian `forge` on PATH, Node ≥ 22.23.4), demo site, skeleton installed in Jira |
| Fri 11 Dec | 03 | Pulse UI running inside Jira |
| Sat 12 Dec | 04 | Setup screen + seeder; ~80 sample issues; demo date pinned |
| Sun 13 Dec | 05 + 06 | Live overview + notes (**skip the issue panel**) |
| Mon 14 Dec | 07 | Flags + one-tap incident in JSM (or Jira fallback) |
| Tue 15 Dec | 08 | Handover job → Confluence page |
| Wed 16 Dec | 09 | Rovo agent: first the 5 MCP-shared actions (`get_shift_notes`, `create_incident`, `get_handover`, `get_ward_safety_trends`, `list_safety_patterns`) + 3 skills; the other 4 only if time |
| Thu 17 Dec | 10 + 11 | Patterns + approval + lead dashboard |
| Fri 18 Dec | 12 | `rovo:mcp` + skill repo. **FEATURE FREEZE 23:59** |
| Sat 19 Dec | 14 (trimmed) + 15 | Hardened, production deploy, sharing link, clean-site test, JUDGES.md |
| Sun 20 Dec | 16 | Video recorded + uploaded (public), Devpost text |
| Mon 21 Dec | 17 | Final checklist. **Submit by 8:00 PM** (the first 300 eligible submissions get swag, so earlier is better) |
| Tue 22 Dec | **buffer only** | Hard deadline **8:00 PM Accra** (12:00 PM PT) |

**If you fall behind, cut in this order:** the issue panel (06) → the 4 extra Rovo actions (09) → learning summary
LLM + Confluence share (11) → CSV export (11) → `ask` inline answers in the command bar (keep the Rovo agent itself).
Never cut 15–17.

## After every prompt: quick checks

- [ ] `cd forge-app && forge lint` shows no errors
- [ ] `cd forge-app/static/safeshift && pnpm build` succeeds (from prompt 03 on)
- [ ] `forge deploy` succeeds, and the app still opens in Jira (Apps → SafeShift)
- [ ] The prompt's own acceptance checks pass
- [ ] `git status` shows no `.env`, token or credential files, then commit

## Useful commands

```bash
cd ~/Desktop/safeshift/forge-app
forge whoami                 # who you're logged in as
forge deploy                 # push code to the development environment
forge install --demo-site    # install on your demo site (first time, or after scope changes: add --upgrade)
forge tunnel                 # run backend code from your laptop with live logs (UI hot reload via port 5173)
forge logs                   # recent logs from the deployed app
forge lint --fix             # check and fix manifest problems
pnpm --dir static/safeshift build   # rebuild the UI before forge deploy
```

## Getting help
- Claude Code has the Forge MCP docs, so ask it "check the Forge docs for …".
- Atlassian Developer Community, using the tag **codegeist-2026**: https://community.developer.atlassian.com/
- If Rovo Chat doesn't appear, you're probably on a free developer site. Use the **demo site** from `forge site provision` (see prompt 01).
