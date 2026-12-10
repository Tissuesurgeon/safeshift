# Prompt 09 — The SafeShift Rovo agent, reusable actions, and skills

> Run `/clear` in Claude Code (opened in `~/Desktop/safeshift`), then paste this prompt.

---

Read `prompts/PROJECT_CONTEXT.md`, `prompts/REFERENCES.md` (rovo:agent, action, rovo:skill, app.rovo, Preview notes),
`forge-app/manifest.yml`, `src/services/*`, and in the UI `components/agent/{CommandBar,AgentPanel}.tsx` and
`data/sample.ts` (`commandAnswer`, `askSuggestions`, `chatThread`, `chatChips`). Use the Forge MCP docs to confirm the
current shape of `rovo:agent`, `action`, `rovo:skill` and `app.rovo` before writing YAML.

## Goal
A **Rovo agent "SafeShift"** that nurses and safety leads can talk to in Rovo Chat (and that Atlassian Automation can
call), built on **reusable `action` modules** (thin wrappers over our services) and **three `rovo:skill` playbooks**.
This targets the **Best Rovo agent** bonus: agent + reusable actions + skills. The in-app **Ask SafeShift** command bar
and chat panel open this agent (or fall back to an in-app LLM answer when Rovo isn't available).

## Context
- Services exist: notes (`ward.getShiftBundle`, `notes.add`), detection (`scanNotes`), incidents (`prefill`,
  `create`), handover (`buildDraft`, `publish`, `get`), and basic counts. Patterns/trends services get fuller in
  prompts 10–11 — create `src/services/trends.ts` now with a simple `getWardSafetyTrends({ ward?, days })` (counts by
  type × ward × shift from `ssKind = "incident" AND ssOccurredAt >= -{days}d`) so the action works today.
- Actions run up to **55 s**, receive `payload` (inputs + `payload.context` with e.g. `jira.issueKey`) and `context`
  (with `accountId`). Inputs come from the LLM — **never trust them for authorisation**.

## Steps
1. **App metadata** (required for `rovo:skill`/`rovo:mcp` from 5 Jan 2027 — add it now):
   ```yaml
   app:
     rovo:
       tag: safeshft                 # ≤ 8 chars
       description: Ward safety — shift handovers, one-tap incident reports and safety pattern alerts   # ≤ 100 chars
       keywords: [handover, incidents, patient-safety, nursing]   # combined ≤ 50 chars
   ```
2. **Actions** (`src/actions/*.ts`, one handler each, exported from `src/index.ts`; keys in snake_case so the same
   names work as MCP tools in prompt 12). Each returns compact JSON: `{ summary: string, data: …, links: [{ title,
   url }] }` — `summary` is a 1–3 sentence plain-English answer the agent can relay.
   | key | verb | inputs | does |
   |---|---|---|---|
   | `get_shift_notes` | GET | `ward` (string, opt), `shiftDate` (string, opt) | notes + flags for the shift |
   | `review_shift_notes` | GET | `ward` (opt) | runs `scanNotes`, returns open flags with phrases |
   | `get_patient_summary` | GET | `bed` (string, req), `ward` (opt) | patient card + that bed's notes this shift |
   | `create_incident` | CREATE | `noteKey` (req), `type` (opt), `harm` (opt), `description` (opt), `anonymous` (boolean, opt) | uses `incidents.prefill` for missing fields, then `incidents.create` |
   | `draft_handover` | GET | `ward` (opt), `shiftDate` (opt) | `buildDraft` synchronously (≤ 45 s; template fallback if LLM slow) → markdown-ish sections |
   | `publish_handover` | CREATE | `ward` (opt), `shiftDate` (opt) | publishes the latest draft as the invoking user |
   | `get_handover` | GET | `ward` (opt), `shiftDate` (opt) | the published handover (title, url, sections) |
   | `get_ward_safety_trends` | GET | `ward` (opt), `days` (integer, opt, default 30) | counts by type/ward/shift + top hotspots |
   | `list_safety_patterns` | GET | `status` (opt: needs-review, in-handovers, watching) | patterns from KVS (empty until prompt 10) |
   Manifest example for one action:
   ```yaml
   action:
     - key: create_incident
       name: Create incident report
       function: act-create-incident
       actionVerb: CREATE
       description: |
         File a patient-safety incident (fall, medication error, near miss) in Jira Service Management from a
         SafeShift shift note. Use only after the nurse confirms. Uses bed numbers and initials only.
       inputs:
         noteKey: { title: Note issue key, type: string, required: true, description: "Jira key of the shift note, e.g. WARD-7" }
         type: { title: Incident type, type: string, required: false, description: "fall | med | near | other" }
         harm: { title: Harm level, type: string, required: false, description: "none | low | moderate | severe" }
         description: { title: What happened, type: string, required: false, description: "Factual description; no names" }
         anonymous: { title: Send without my name, type: boolean, required: false, description: "Hide the reporter" }
   function:
     - key: act-create-incident
       handler: index.actCreateIncident
   ```
   (Use block-style YAML if lint rejects flow maps.) Defaults: `ward` → config `defaultWard`; `shiftDate` → current
   shift. If `payload.context.jira.issueKey` is a SafeShift note and `noteKey` is missing/invalid, use it. Validate
   `noteKey` against `^[A-Z][A-Z0-9]+-\d+$` and that it is an `ss-note`. Permission: run Jira calls `asUser()` so
   the invoking user's permissions apply.
3. **Agent prompt** in `forge-app/rovo/agent-prompt.md` (resource `agent-res` → path `rovo`), covering:
   - **Role:** "You are SafeShift, a calm, precise patient-safety assistant for hospital ward nurses and safety leads."
   - **Jobs** (separated with `---`): A. Summarise a shift / a bed. B. Find possible incidents in notes. C. File an
     incident (ALWAYS show the pre-filled details and get explicit confirmation before `create_incident`). D. Draft
     and publish the handover (draft first, show it, publish only when asked). E. Explain safety trends and patterns.
   - **Rules:** beds + initials only — if a user types a full name or date of birth, don't repeat it and remind them;
     never give clinical diagnoses or medication advice — refer to the doctor / local policy; never approve safety
     patterns (only the safety lead does that in the SafeShift app); say when data is sample data; cite Jira keys
     and Confluence links from action results; keep answers short with severity as word + emoji (🔴 critical,
     🟠 high, 🟡 medium, 🔵 low).
   - **Output format** for handovers: Safety alerts → Patients to watch → Tasks for the day team → Incidents reported.
4. **Agent module:**
   ```yaml
   rovo:agent:
     - key: safeshift-agent
       name: SafeShift
       description: Ward safety assistant — summarises shifts, flags possible incidents, files reports and writes handovers.
       icon: resource:main;agent-icon.svg      # add static/safeshift/public/agent-icon.svg (mint→violet orb)
       prompt: resource:agent-res;agent-prompt.md
       conversationStarters:
         - Summarise last night on Ward B
         - Any possible incidents in tonight's notes?
         - Draft the handover for Ward B
         - What safety patterns are we seeing on night shifts?
       followUpPrompt: Suggest up to 3 short next steps a ward nurse or safety lead would take.
       actions: [get_shift_notes, review_shift_notes, get_patient_summary, create_incident, draft_handover,
                 publish_handover, get_handover, get_ward_safety_trends, list_safety_patterns]
       skills: [shift-handover, incident-triage, safety-patterns]
   resources:
     - key: agent-res
       path: rovo
   ```
5. **Skills** (`rovo:skill`, Preview). Create `forge-app/skills/<name>/SKILL.md` — frontmatter `name` must equal the
   folder name (lowercase, hyphens, ≤ 55 chars), `description` ≥ 50 chars explaining when to use it, `allowed-tools`
   listing the actions, then step-by-step instructions, result interpretation, and error handling:
   - `shift-handover` → tools `get_shift_notes draft_handover publish_handover get_handover`
   - `incident-triage` → `get_shift_notes review_shift_notes get_patient_summary create_incident` (confirmation step
     mandatory; how to choose type/harm; what to do if JSM is not configured → incident goes to Jira)
   - `safety-patterns` → `get_ward_safety_trends list_safety_patterns` (explain counts, ward × shift hotspots, and
     that approval happens in the app)
   ```yaml
   rovo:skill:
     - key: shift-handover
       source: { dir: skills/shift-handover }
       dependencies: { tools: [get_shift_notes, draft_handover, publish_handover, get_handover] }
   ```
   Skills keep the agent prompt short — workflow detail lives in the skills, the prompt keeps role + rules.
6. **In-app Ask SafeShift:**
   - `CommandBar` and `AgentPanel`: if `rovo.isEnabled()` → actions/suggestions call
     `rovo.open({ type: 'forge', agentKey: 'safeshift-agent', agentName: 'SafeShift', prompt })` (e.g. "Summarise Bed 12").
   - Else (or for the inline answer in the command bar) → new resolver `ask({ question, ward })` that builds a
     grounded answer with `chatJson` from the shift bundle + trends (returns `{ answer, sources: [{ key, title }] }`),
     with a rules fallback ("Here's what I found: …"). Keep the existing answer layout with sources.
7. Deploy, `forge install --upgrade`. Test in **Rovo Chat** on the demo site (agent picker → search "SafeShift").
   Use `forge tunnel` to watch action invocations.
8. Commit: `Step 09: Rovo agent, 9 actions, 3 skills, Ask SafeShift`.

## Acceptance checks
- Rovo Chat → SafeShift appears with its icon and 4 conversation starters.
- "Summarise last night on Ward B" → short summary citing beds and Jira keys (calls `get_shift_notes`).
- "Any possible incidents tonight?" → lists the fall / late insulin / near miss with phrases.
- "Report the fall in Bed 07" → shows prefilled details and asks to confirm → Rovo shows its CREATE confirmation →
  a JSM request is created and linked (same as the app).
- "Draft the handover for Ward B" → structured handover; "publish it" → Confluence page link.
- Typing "Mrs Akosua Mensah, born 1950…" → the agent doesn't repeat the name and reminds about beds + initials.
- Ctrl/⌘K → "Summarise Bed 12" opens the Rovo sidebar with the SafeShift agent; with Rovo disabled, the inline answer
  still appears with sources.
- `forge lint` passes (skills validated at deploy); typechecks and builds pass.

## Don't
- Don't put long workflows in the agent prompt — use skills. Keep the manifest under 200 KB (prompt is a resource).
- Don't add an "approve pattern" action. Don't let any CREATE action run without the user's confirmation.
- Don't use action inputs for permission decisions; use `context.accountId` + `asUser()`.
