# Prompt 16 — Devpost submission text + demo video script (under 5 minutes)

> Run `/clear` in Claude Code (opened in `~/Desktop/safeshift`), then paste this prompt. Planned for **Sat 19 – Sun 20 Dec**.

---

Read `prompts/PROJECT_CONTEXT.md`, `docs/ARCHITECTURE.md`, `docs/HOW_IT_USES_FORGE.md`, `docs/JUDGES.md`,
`docs/DEV_NOTES.md` (install link, skill repo URL, what worked for MCP/Teamwork Graph), and the Codegeist rules
(https://codegeist2026.devpost.com/rules — video < 5 min, public YouTube, no copyrighted music, no third-party
trademarks without permission, English).

## Goal
Write two files in my voice — **first person, plain English, a nurse who learned to build** — that a nurse and a
judge can both follow:
1. `docs/DEVPOST.md` — every field of the Devpost submission, ready to paste.
2. `docs/VIDEO_SCRIPT.md` — a shot list with timecodes and voiceover, **4:30–4:45 total**, plus recording instructions.
Use real numbers from the app (counts, steps) — replace the placeholders in the draft below with what my app actually shows.

## 1. DEVPOST.md — fields
- **Project name:** SafeShift
- **Elevator pitch (≤ 200 chars):** e.g. "A Forge app that turns nurses' shift notes into one-tap incident reports, writes the
  handover in Confluence, and brings safety patterns back to the next shift — with a Rovo agent and MCP tools."
- **Inspiration** — my experience at handover (things said at 7 a.m. that never become reports; lessons that never
  reach the next night shift). 120–180 words, no patient details.
- **What it does** — the loop: notes → flags → one-tap JSM incident → handover in Confluence → patterns → approved
  alert in the next handover; the Rovo agent; the MCP tools; human-in-the-loop; sample data only.
- **How I built it** — architecture ("one brain, three faces": services used by Custom UI resolvers, Rovo actions and
  MCP tools), each Forge module and why, the Pulse UI reused from my shadcn design, AI with a rules safety net, async
  jobs for long work, entity properties for portable data. Include the **"How it meets the Forge requirement"**
  paragraph from `HOW_IT_USES_FORGE.md`.
- **Challenges** — e.g. 25-second resolver limit → async job + polling; making it work on any judge site (no custom
  fields, product fallbacks); keeping AI honest (quoted phrase must exist in the note); Rovo availability on dev sites.
- **Accomplishments**, **What I learned**, **What's next** (pilot with a ward, NEWS2 integration, SBAR/I-PASS
  templates, Marketplace listing, more languages).
- **Built with** tags: forge, atlassian, jira, jira-service-management, confluence, rovo, rovo-mcp, forge-llm,
  typescript, react, tailwindcss, shadcn-ui, vite (+ teamwork-graph if done).
- **Try it out:** install link (from JUDGES.md), public skill repo URL, YouTube URL (fill after upload).
- **Category:** Apps for Specialized Industries.
- **Bonus prize write-ups** (short, concrete, with module names):
  - *Best Agents:* `rovo:agent` "SafeShift" + 9 reusable `action` modules + 3 `rovo:skill` playbooks; confirmation
    before CREATE; usable in chat, the editor and Automation.
  - *Best app with Atlassian MCP:* `rovo:mcp` exposing `get_ward_safety_trends`, `get_handover`, `create_incident`,
    `get_shift_notes`, `list_safety_patterns`; dry-run-then-confirm design; open-source `SKILL.md` (Apache-2.0) link.
  - *Teamwork Graph* (only if prompt 13 shipped): curated queries for the day team and share-with lists.
- **Testing instructions:** link to `docs/JUDGES.md` (paste the short version too).

## 2. VIDEO_SCRIPT.md — draft to refine (keep it under 4:45)

| Time | Screen (shot) | Voiceover (me, first person) |
|---|---|---|
| 0:00–0:20 | Title card "SafeShift — safer shift changes" (plain background, my name), then my face or the overview | "I'm Richard, and I'm a nurse. Every morning at seven, one tired nurse hands the ward to another. Things said at handover, like 'she was on the floor at two' or 'the insulin was late', often never become incident reports. And what we learn from incidents rarely reaches the next night shift. I built SafeShift to close that loop, inside Jira, Confluence and Rovo." |
| 0:20–0:45 | Jira → Apps → SafeShift, overview (dark mode), slow scroll | "This is SafeShift, a Forge app running in Jira. It's 6:18, forty-two minutes to handover. Everything here is live Jira data. Every patient, note and task is a Jira issue, shown as bed and initials only, and it's all sample data. Patients are ranked by risk. At the top is a safety alert our safety lead approved. I'll come back to that." |
| 0:45–1:10 | Review notes: flags with highlighted phrases; mark one "Not an incident" + Undo toast | "Step two is to review notes. SafeShift read the night's notes and flagged the ones that sound like incidents. It highlights the exact words, 'found M.A. on the floor beside her bed', with a confidence score. Forge's hosted AI does the reading, and if AI isn't available, built-in rules still catch it. This one is ordinary care, so I mark it 'not an incident'." |
| 1:10–1:35 | Report in one tap: Sheet with AI-filled fields, choose harm, Send; toast; open JSM request in the queue | "For the fall, I tap Report. Seven of nine fields are already filled in from the note. I check what happened, choose the harm level and send. That's a real request in Jira Service Management, linked back to the note. It takes under a minute, instead of a form nobody has time for." |
| 1:35–2:15 | Write handover: agent steps ticking, document streaming; Publish; Confluence page; "I've read" | "Step three is to write the handover. The agent works in the background. It reads sixteen notes, checks eleven tasks, looks for safety alerts, and writes the handover section by section: the safety alert first, then patients to watch with the action first, tasks for the day team, and the incident I just reported. I review it and publish. Here it is in Confluence, with status labels and links back to every Jira issue. The day nurse taps 'I've read the handover', and that's recorded on the page." |
| 2:15–3:05 | Switch to Safety lead: KPIs, pattern card with sparkline, heat grid hotspot, Approve dialog edit + approve; back to nurse overview showing the alert | "Now I'm the safety lead. Every hour, SafeShift looks for patterns across all wards. It found four falls on Ward B night shifts in two weeks, when there's usually one, and three of them happened between one and four in the morning. The heat grid shows the same hotspot. The agent drafts an alert, but a person decides. The safety lead edits it and approves. From tonight, every Ward B night handover starts with that alert. That's the loop: a note becomes a report, reports become a pattern, and the pattern reaches the next shift." |
| 3:05–3:45 | Rovo Chat → SafeShift agent: "Any possible incidents tonight?" → answer with keys; "Report the fall in Bed 07" → confirmation card | "The same brain is also a Rovo agent. In Rovo Chat I ask: any possible incidents tonight? It uses SafeShift's actions and skills, and answers with the Jira keys. I can ask it to report the fall. It shows me the details and waits for my confirmation. It can draft the handover too." |
| 3:45–4:10 | Rovo Studio custom agent (or MCP client) calling `get_ward_safety_trends`; skill repo on screen | "With Forge's Rovo MCP module, SafeShift's tools also work in other AI agents. Here a custom agent asks for Ward B's safety trends and gets real counts. I've published an open-source skill file so anyone can plug SafeShift into their own agent." |
| 4:10–4:40 | Architecture slide (simple diagram) → JUDGES install link → end card | "Under the hood, SafeShift is one Forge app. It has a Custom UI built from shadcn components, resolvers, an async job queue, a scheduled trigger, Forge storage, Forge's AI, a Rovo agent with nine actions and three skills, and an MCP server, working across Jira, Jira Service Management and Confluence. Judges can install it from one link and load a sample ward with one click. Nurses already know what's going wrong on their wards. SafeShift makes sure the next shift knows too." |

Ask Claude Code to: time the voiceover at ~140 words/min and trim to fit; check every on-screen claim matches the app;
replace numbers with real ones; add a 1-line on-screen caption per shot (for viewers watching muted).

## 3. Recording instructions (put these at the end of VIDEO_SCRIPT.md)
- **Tools on Linux:** OBS Studio (`sudo apt install obs-studio`) at 1920×1080, 30 fps; edit in Kdenlive or Shotcut
  (`sudo apt install kdenlive`). Record voice separately with a headset mic in a quiet room; or record live and redo
  bad takes.
- **Set the stage:** production app on the demo site; Jira **dark theme**; demo clock 06:18; fresh **Remove → Load
  sample ward** right before recording; browser zoom 110%; hide bookmarks bar and other tabs; close notifications;
  no personal emails or tokens visible.
- **Music:** none is safest. If you want background music, use only tracks you have rights to (e.g. YouTube Audio
  Library tracks marked as free to use) at low volume. **No copyrighted music.**
- **Trademarks:** avoid showing other companies' logos (e.g. third-party apps, MCP clients). Prefer the Rovo Studio
  agent for the MCP shot; if you show an external client, keep its branding off-screen.
- **Upload:** YouTube → visibility **Public** (not unlisted) → title "SafeShift — Codegeist 2026 (Forge · Rovo · MCP)"
  → description with the install link and repo → check the length is under 5:00 → paste the URL into DEVPOST.md.
- Add English captions (YouTube auto-captions → review and fix medical terms).

## Acceptance checks
- `docs/DEVPOST.md` has every field filled with real links (YouTube placeholder until uploaded).
- `docs/VIDEO_SCRIPT.md` reads aloud in 4:30–4:45; every shot exists in the app; captions listed.
- No patient identifiers, no copyrighted music, no unnecessary third-party logos.

## Don't
- Don't overclaim (no "clinically validated", no "reduces falls by X%" — say "designed to").
- Don't use jargon a nurse wouldn't use; explain Forge terms in one short phrase when first used.
