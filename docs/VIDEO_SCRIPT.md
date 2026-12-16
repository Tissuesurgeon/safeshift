# SafeShift demo video: script and voiceover

The picture is finished: `video/out/safeshift-demo.mp4`, **4:28**, 1080p30, no audio. This file is the voiceover to
lay over it. It's written to the real cut (`video/remotion/timeline.ts`), one take per shot, at about 140 words a
minute with a little room left in each shot.

Shots overlap by 0.4 s (fade transitions). The time ranges below are where each shot sits in the final video.

| # | Time | Shot (on screen) | Budget | Voiceover (me, first person) |
|---|---|---|---|---|
| 1 | 0:00–0:20 | **Intro card**: clock 06:58 → 07:00 · "She was on the floor at two." · SafeShift logo | 20 s | I'm a nurse. At seven every morning, a tired nurse hands over the ward. Things like "she was on the floor at two" never get reported. And the lesson rarely reaches the next night shift. So I built SafeShift. |
| 2 | 0:20–0:38 | **Overview** in Jira: patients ranked by risk, tasks due | 18 s | This is SafeShift, a Forge app inside Jira. It's 6:18, forty-two minutes to handover. Every patient, note and task here is a Jira issue, shown as bed and initials. It's all sample data. |
| 3 | 0:38–1:03 | **Review notes**: flags with highlighted phrases, readiness checklist, "Not an incident" + undo | 25 s | First, I review the night's notes. SafeShift flags the ones that sound like incidents and highlights the exact words, with how sure it is. Forge's hosted AI does the reading, and if it isn't available, built-in rules still catch it. This one is ordinary care, so I mark it "not an incident". |
| 4 | 1:03–1:27 | **Report in one tap**: prefilled sheet, harm level, 5th-fall warning, Send | 25 s | For the fall, I tap Report. Seven of nine fields are already filled in from the note. I check what happened and choose the harm level. It warns me this is the fifth fall on Ward B in two weeks. I send it, and it's logged and linked back to the note. |
| 5 | 1:27–1:59 | **Write the handover**: agent steps (sped up), document writes, Publish, "I've read" | 32 s | Next, the handover. The agent works in the background. It reads the notes, checks the tasks and looks for safety alerts. Then it writes the handover section by section: patients to watch with the action first, tasks for the day team, and the incident I just reported. I review it and publish it to Confluence. The day nurse taps "I've read the handover". |
| 6 | 1:59–2:22 | **Confluence page**: patients, tasks, incident, read receipt | 23 s | Here it is in Confluence. Every patient and every task links back to its Jira issue, and tonight's incident is on the page. The read receipt is recorded too, so the safety lead can see the handover was actually read. |
| 7 | 2:21–3:02 | **Safety lead**: KPIs, pattern card, heat grid, approve dialog, alert on overview | 40 s | Now I'm the safety lead. Every hour, SafeShift looks for patterns across all wards. It found five falls on Ward B night shifts in two weeks, when there's usually about one. The heat grid shows the same hotspot. The agent drafts an alert, but a person decides, so I approve it. From now on, every Ward B night handover starts with that alert. That's the loop: a note becomes a report, reports become a pattern, and the pattern reaches the next shift. |
| 8 | 3:01–3:31 | **Rovo agent card**: 9 actions, 3 skills, "asks first" | 30 s | The same logic is also a Rovo agent. It has nine actions and three skills, for handover, incident triage and safety patterns. In Rovo Chat you can ask "any possible incidents tonight?", and it answers with the Jira keys. Before it reports an incident or publishes a handover, it asks you to confirm. |
| 9 | 3:31–3:53 | **MCP card**: SafeShift MCP, 5 tools, dry-run create, SKILL.md | 22 s | With Forge's Rovo MCP module, five of those tools work in other AI agents too. They return real counts from Jira, and creating an incident is a dry run until you confirm. There's also an open-source skill file to plug SafeShift into your own agent. |
| 10 | 3:52–4:17 | **Architecture card**: one brain, three faces; Forge services | 24 s | It's all one Forge app. The Custom UI, the Rovo agent and the MCP tools all call the same services. It uses Forge's AI with a rules fallback, an async job queue, an hourly scan and Forge storage, across Jira, Service Management and Confluence. No servers of my own. |
| 11 | 4:16–4:28 | **End card**: "Now the next shift knows too." · install link | 12 s | Nurses already know what's going wrong on their wards. SafeShift makes sure the next shift knows too. |

## Check before recording

- Every claim above matches the cut. Numbers are from the sample ward: 7 of 9 fields prefilled, the 5th fall on Ward B
  in 14 days, 9 actions, 3 skills, 5 MCP tools.
- Shot 7 says "five falls" because the fall reported in shot 4 is counted. That's also what the on-screen caption says.

## Recording the voiceover

1. **Record one file per shot** (`intro`, `overview`, `notes`, `report`, `handover`, `confluence`, `lead`, `agent`,
   `mcp`, `architecture`, `end`). Use a headset mic in a quiet room. Audacity works: `sudo apt install audacity`.
   Export each one as WAV, 48 kHz.
2. Play the shot in Remotion Studio (`cd video && npm run studio`) while you read, so you speak at the picture's pace.
   Each take must be **shorter than its budget**. A longer take is cut off at the end of the shot.
3. Put the files in `video/public/voice/` and list them in `VOICE` in `video/remotion/timeline.ts`:
   ```ts
   export const VOICE: Partial<Record<string, string>> = {
     intro: 'voice/intro.wav',
     overview: 'voice/overview.wav',
     // …
   }
   ```
4. Render: `npm run render` → `video/out/safeshift-demo.mp4`, now with sound. Each take starts when its shot starts.

## Music

None. That's the safest option under the rules. If you add any, use only a track you have the rights to (for example
from the YouTube Audio Library, marked free to use), at low volume under the voice.

## Upload

- YouTube, visibility **Public** (not unlisted).
- Title: `SafeShift: Codegeist 2026 (Forge · Rovo · MCP)`.
- Description: one-line pitch, the install link from `docs/JUDGES.md`, and the repo link.
- Check the length on YouTube is under 5:00. Turn on auto-captions, then fix the medical terms.
- Paste the YouTube URL into the Devpost submission.
