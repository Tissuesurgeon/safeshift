## Inspiration

I'm a nurse. Every morning at seven, one tired nurse hands the ward over to another. In that handover you hear things like *"she was on the floor at two"* or *"the insulin went in late"*. Often they never become incident reports. The form is long, the shift is over, and the moment passes.

The second gap is the one that bothered me most. Even when incidents are reported, what we learn from them rarely gets back to the next night shift. A safety team might spot that falls are rising on one ward at night, but that knowledge sits in a spreadsheet or a meeting. It doesn't reach the nurse who starts at 19:00 that evening.

Most hospitals already keep shift notes, incident reports and handover documents, but in separate places that don't talk to each other. I wanted to join them into **one loop**:

> a note becomes a report → reports become a pattern → the pattern reaches the next shift.

Atlassian already has all the parts: Jira for work items, Jira Service Management for reports, Confluence for documents and Rovo for AI. **SafeShift** is the Forge app that connects them.

## What it does

1. **Shift notes and tasks are Jira issues** in a normal Jira project.
2. SafeShift **flags possible incidents** (falls, medication errors, near misses) and highlights the exact words in the note.
3. The nurse **reports it in one tap** with a prefilled form. It goes to Jira Service Management, or becomes a Jira issue if JSM isn't set up.
4. SafeShift **drafts the handover**, and the nurse **publishes it to Confluence**. The day nurse taps *"I've read the handover"*.
5. An hourly scan **finds patterns**, for example *"4 falls on Ward B night shifts in 14 days, usually about 1"*.
6. After a **safety lead approves** a pattern, it opens every handover for that ward and shift.

The same logic also runs as a **Rovo agent** (9 actions, 3 skills) and as **MCP tools** that other AI agents can call.

People stay in control at every step. SafeShift only flags and drafts: nurses send the reports and publish the handovers, and only a safety lead can turn a pattern into an alert. All data is made up, and patients only ever appear as a bed number and initials.

## How I built it

### One brain, three faces

All the real logic lives in `src/services`: notes, detection, incidents, handover, patterns, trends and seeding. Three thin layers call it:

- **Custom UI** (React, Vite, Tailwind, shadcn/ui) through `@forge/resolver`
- **Rovo agent**: 9 `action` modules and 3 `rovo:skill` playbooks (shift handover, incident triage, safety patterns)
- **MCP server** (`rovo:mcp`): 5 of those actions exposed as tools to Claude Code, Cursor or Rovo Studio

When I fixed a bug in a service, the UI, the agent and the MCP tools all got the fix at once.

### Forge modules

| Module | Why |
|---|---|
| `jira:globalPage` | The ward app: overview, notes review, incident sheet, handover, safety lead dashboard |
| `jira:adminPage` | Setup: products check, ward project, Confluence space, JSM or Jira mode, safety leads, one-click sample ward |
| `jira:issuePanel` | The flag and the one-tap report, right on the note |
| `jira:entityProperty` | Indexes a `safeshift` issue property so JQL can filter by ward, shift and kind. No custom fields, so it works on any site |
| `trigger` | Re-checks a note when it's created or edited |
| `scheduledTrigger` | The hourly pattern scan |
| `consumer` | An async events queue for long jobs: seeding, handover drafting, scans |
| `llm` | Forge LLM (Claude) for detection, report prefill, handover writing and pattern copy |
| `rovo:agent`, `action` ×9, `rovo:skill` ×3, `rovo:mcp` | The agent and the MCP tools |

Everything runs on Atlassian infrastructure. The app has **no egress** and uses **10 scopes**. User actions run `asUser()` so Jira permissions apply. Only the seeder, triggers and background jobs run `asApp()`.

### AI with a safety net

Every AI step has a fallback made of rules and templates. Detection always runs a regex rule set, and the LLM is a second opinion. To stop the model inventing evidence, it has to quote the note, and I only accept the quote if it appears in the note word for word:

$$
\text{accept}(q, n) \iff q \neq \varnothing \;\wedge\; q \sqsubseteq n \;\wedge\; |q| \le 120
$$

where $q \sqsubseteq n$ means $q$ is an exact substring of the note $n$. If the quote fails, the rules decide. If the model says "nothing here" but the rules matched with confidence $\ge 80$, the rules win. Missing a fall costs more than a false alarm, so a strong rule match can't be overruled.

I never hard-code a model ID. At runtime SafeShift lists the available models and picks the newest active Sonnet, falling back to Haiku. When the LLM is down, the UI tells you, for example *"Built from your notes"* or *"Answered from rules"*.

### Finding patterns

Incidents are grouped by $(\text{type}, \text{ward}, \text{shift})$. For each group, $c_{14}$ is the count in the last 14 days, and the baseline $b$ is the usual count per 14 days over the 6 weeks before that:

$$
b = \frac{\#\{\text{incidents with age} \in [14, 56) \text{ days}\}}{3}
$$

A group becomes a candidate pattern when

$$
c_{14} \ge 3 \quad\text{and}\quad c_{14} \ge 2 \cdot \max(b,\ 0.5)
$$

The floor of $0.5$ matters. Without it, a ward with no history ($b = 0$) would raise an alert on any single incident. With it, you need at least 3 incidents, and at least twice what's normal for that ward. If the same type and shift crosses the line on two or more wards, they merge into one cross-ward pattern. I also look for a time cluster: the largest set of incidents within a 3-hour window, with hours after midnight counted as $h + 24$ so that 23:00 and 01:00 end up next to each other. That gives the safety lead lines like *"3 of 4 between 01:00 and 04:00"*.

The hourly scan only asks the LLM for new wording when a pattern's inputs change (I keep a hash of them), so most scans don't call the LLM at all.

### Designing for a judge's fresh site

Judges install from a link onto their own site, so I couldn't depend on anything I had set up by hand. I used no custom fields, only labels and entity properties. Confluence is optional: without it, the handover is saved in SafeShift and can be copied as text. JSM is optional too: without it, incidents become Jira issues labelled `ss-incident`. The admin page loads a whole sample ward with one click (more than 110 issues with 8 weeks of history) and can remove it again.

I built SafeShift step by step with Claude Code, from a set of prompts I wrote for each stage. It has 49 unit tests and a smoke test that opens every screen in standalone mode and checks for console errors.

## Challenges I faced

- **The 25-second resolver limit.** Writing a handover means reading every note and task, checking alerts and writing each section. That doesn't fit in one resolver call. I moved it to an async events consumer that writes its progress to KVS while the UI polls it, so the nurse sees the agent's steps tick by instead of a spinner.
- **Keeping the AI honest.** Early on, the model sometimes "quoted" a phrase that wasn't in the note. The exact-substring check above fixed that, and it also lets the UI highlight the exact words.
- **Reasoning models running out of tokens.** Newer models think before they answer. With a token limit sized only for the answer, they sometimes stopped mid-thought and returned no text, and the app quietly fell back to templates. I now give them more room, $\text{budget}(a) = \max(4096,\ 4a)$ for an answer of $a$ tokens, and I log the finish reason when a reply can't be used.
- **One bad reply switching AI off everywhere.** My back-off treated a badly formed reply as an outage and turned AI off across the app for 5 minutes. Now a parse error only falls back for that one call.
- **JSM request types.** Some request types have no summary or description field, or have extra required fields, so creating an incident failed with HTTP 400. Setup now checks each request type and only offers ones SafeShift can actually use.
- **A tooling surprise.** Foundry's `forge` (an Ethereum tool) was on my PATH and shadowed the Atlassian Forge CLI. Now I check `forge --version` before every deploy.

## What I learned

- **Forge does a lot for you.** Auth, hosting, storage, queues, schedules, AI and an MCP endpoint all come from one `manifest.yml`, with no servers to run and no data leaving Atlassian.
- **Build AI features with a fallback from day one.** Putting the rules first and the LLM on top made the app predictable, easy to test and safe to demo. It also made me think hard about what the AI is actually adding.
- **Keep the logic in one place.** Because the UI, the agent and the MCP tools share the same services, adding the Rovo agent and the MCP server meant writing thin wrappers, not new logic.
- **Simple statistics work well.** The $2\times$ baseline rule with a floor is easy to explain to a safety lead, and being able to explain it matters more than being clever.
- **People decide.** Writing "only a person sends, only a lead approves" into the agent prompt, the UI copy and the server checks made the whole design clearer.
- And as a nurse: I can build the tool I always wanted on shift.
