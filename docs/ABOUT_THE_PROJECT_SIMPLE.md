**SafeShift turns nurses' shift notes into incident reports, handovers and early warnings, all inside Jira, Confluence and Rovo.**

## Inspiration

I'm a nurse. Every morning at seven, the night nurse hands the ward over to the day nurse. That's when you hear things like *"she was on the floor at two"* or *"the insulin was given late."*

Often these never get reported. The forms are long, the shift is over, and everyone is tired. Even when they are reported, the lesson rarely gets back to the ward. If falls keep happening on one ward at night, the next night nurse often doesn't know.

I wanted to close that gap with one simple loop:

> **a shift note → an incident report → a pattern → a warning for the next shift**

## What it does

1. **Nurses write their shift notes** in Jira, as usual.
2. **SafeShift reads the notes** and flags anything that sounds like an incident, such as a fall, a medication error or a near miss. It highlights the exact words.
3. **The nurse reports it in one tap.** The report is already filled in from the note, so it takes under a minute.
4. **SafeShift writes the handover** and the nurse publishes it to Confluence. The day nurse taps "I've read it."
5. **Every hour, SafeShift looks for patterns**, for example *"5 falls on Ward B at night in two weeks, when there's usually about 1."*
6. **A safety lead approves the warning**, and it then appears at the top of every handover for that ward and shift.

The same features work in **Rovo Chat**: you can ask the SafeShift agent *"Any possible incidents tonight?"* Other AI tools can use SafeShift too, through Atlassian's MCP support.

**People stay in charge.** SafeShift only suggests. A nurse decides what gets reported, and a safety lead decides which warnings go out. All the demo data is made up, and patients appear only as a bed number and initials.

## How I built it

- **Atlassian Forge:** the whole app runs on Atlassian's platform, with no servers of my own. The data never leaves Atlassian.
- **Jira, Jira Service Management and Confluence:** notes and tasks are Jira issues, incident reports go to Jira Service Management, and handovers are Confluence pages.
- **AI with a backup:** Claude, through Forge's built-in AI, reads the notes and writes the handovers. If the AI isn't available, simple built-in rules take over, so the app always works.
- **One brain, three ways in:** the app screens, the Rovo agent and the MCP tools all use the same core code, so they always give the same answers.
- **Design:** the screens are built with React and Tailwind in a dark, calm design I made for night shifts. Anything the AI writes is marked with its own colour.
- **Easy to try:** judges install the app from one link and load a sample ward with one click.

The pattern check is deliberately simple, so a safety lead can explain it. If $c$ is the number of incidents of one type, on one ward and shift, in the last 14 days, and $b$ is the usual number for 14 days, SafeShift raises a pattern when:

$$
c \ge 3 \quad \text{and} \quad c \ge 2 \times \max(b,\ 0.5)
$$

In plain words: at least 3 incidents, and at least twice as many as normal.

## Challenges I ran into

- **Keeping the AI honest.** At first the AI sometimes "quoted" words that weren't in the note. Now SafeShift only accepts a quote that matches the note word for word.
- **Slow tasks.** Writing a full handover takes longer than a screen is allowed to wait. I moved it into a background job and show the nurse each step as it happens.
- **Working on any site.** Judges install the app on their own Atlassian site, so it can't depend on manual setup. If Jira Service Management or Confluence isn't there, SafeShift still works.
- **Small but painful bugs.** One badly formatted AI reply once switched the AI off for the whole app. Now it only affects that one request.

## Accomplishments that I'm proud of

- The full loop works end to end, from a note at 2 a.m. to a warning in the next night's handover.
- Reporting an incident takes one tap instead of a long form.
- The app still works with the AI switched off.
- One Forge app covers Jira, Jira Service Management, Confluence, a Rovo agent and MCP tools.

## What I learned

- **Always give AI a backup.** Simple rules underneath made the app reliable and easy to test.
- **Simple beats clever.** A rule a safety lead can explain is better than one nobody trusts.
- **People should make the final call**, especially in healthcare.
- And as a nurse, I learned that I can build the tool I always wished I had on shift.

## What's next for SafeShift

- Try it with a real ward team, using real workflows but no real patient data until it's approved.
- Add handover formats nurses already know, such as SBAR.
- Link warnings to early-warning scores such as NEWS2.
- Support more languages, and publish it on the Atlassian Marketplace.
