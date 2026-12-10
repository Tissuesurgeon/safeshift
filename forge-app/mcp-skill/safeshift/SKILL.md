---
name: safeshift
description: Use SafeShift's MCP tools to read ward safety trends, fetch the latest nursing shift handover, and file patient-safety incidents in Jira Service Management. Use when a user asks about falls, medication errors or near misses on a hospital ward, or wants the handover.
license: Apache-2.0
compatibility: Requires the SafeShift Forge app installed on an Atlassian Cloud site with its MCP tools enabled by an admin.
---

# SafeShift

SafeShift is an Atlassian Forge app for hospital wards. Shift notes and tasks live in Jira, handovers are published to Confluence, incidents go to Jira Service Management, and an agent spots safety patterns (for example "4 falls on Ward B nights in 14 days, usually 1") for a safety lead to approve.

## Connect

- MCP endpoint: `https://mcp.atlassian.com/forge/<APP_ID>`, where `<APP_ID>` is the UUID after `ari:cloud:ecosystem::app/` in the app's `manifest.yml` (ask the person who installed SafeShift).
- Authentication is OAuth: the first call opens an Atlassian consent screen; pick the site where SafeShift is installed.
- A site or org admin must enable the tools first: admin.atlassian.com → Apps → Sites → your site → Connected apps → SafeShift → app details → enable the MCP tools.
- Atlassian may group the tools behind a discovery tool, for example `discover_safeshft_handover_incidents_patient_safety_nursing`. Call it to list the tools below.

## Tools

| Tool | Use it when | Key inputs | Returns |
|---|---|---|---|
| `get_ward_safety_trends` | "What's happening on Ward B?", trends, hotspots | `ward` (optional), `days` 1–90 (default 30) | `total`, `byType`, `byShift`, top 5 `hotspots` (ward · shift · type: count), `sample` |
| `list_safety_patterns` | "Are there any patterns?", "What alerts are live?" | `status` (optional: `needs-review`, `in-handovers`, `watching`) | patterns with title, status, 14/30-day counts, usual rate |
| `get_handover` | "Give me last night's handover" | `ward`, `shiftDate` (YYYY-MM-DD, optional) | title, Confluence `url`, `text` |
| `get_shift_notes` | Before filing an incident, or to summarise a shift | `ward`, `shiftDate` (optional) | notes (key, time, bed, initials, text, flag), patients to watch, open tasks |
| `create_incident` | The user wants to report a fall, medication error or near miss | `noteKey` (e.g. `WARD-12`), `type` (`fall`/`med`/`near`/`other`), `harm` (`none`/`low`/`moderate`/`severe`), `description`, `anonymous`, `confirmed` | without `confirmed`: a preview (nothing created); with `confirmed: true`: the incident key and link |

Every result has `summary` (1–3 sentences you can relay), `data` and `links`. On failure you get `error: { code, message, hint?, validValues? }` instead.

## Workflows

**A. "What's happening on Ward B?"**
1. `get_ward_safety_trends` with `ward: "Ward B"`, `days: 30`.
2. Lead with the total, then the top 2–3 hotspots, then night vs day. Small numbers swing: say "worth a look", not "proven".
3. Optionally `list_safety_patterns` to say which patterns a safety lead has already approved.

**B. "Give me last night's handover"**
1. `get_handover` with the ward.
2. Show the text in this order: Safety alerts → Patients to watch → Tasks → Incidents. Include the Confluence link.
3. If only a draft exists, say so: drafting and publishing happen in the SafeShift app or its Rovo agent.

**C. "Report this fall"**
1. `get_shift_notes` for the ward; find the note (the flag shows `Possible fall`, the key looks like `WARD-12`).
2. `create_incident` with `noteKey` and your best `type`/`harm`, **without** `confirmed`. This creates nothing.
3. Show the preview (type, bed + initials, when, what happened, harm) and ask: "Shall I send this?"
4. Only after an explicit yes, call `create_incident` again with `confirmed: true`. Reply with the key and link.
5. If the result says `duplicate: true`, the note was already reported: give the existing key.

## Safety rules

- Patients are identified by **bed number and initials only**. If a user types a full name, date of birth or hospital number, don't repeat it; remind them to use bed + initials.
- No clinical diagnoses or medication advice: refer to the doctor on call or local policy.
- **Never file an incident without the user's explicit confirmation.** Never set `confirmed: true` on the first call.
- You can't approve or dismiss safety patterns; a safety lead does that in the SafeShift app.
- If a result has `sample: true` or its summary says "sample data", tell the user once.

## Errors

| Code | Meaning | What to do |
|---|---|---|
| `NOT_CONFIGURED` | SafeShift isn't set up on this site | Ask a Jira admin to open Jira settings → Apps → SafeShift setup |
| `PERMISSION` | The signed-in user can't see that project or service desk | Suggest asking a Jira admin, or sending anonymously |
| `BAD_INPUT` | Unknown ward, bad key or `days` out of range | List `validValues` (the configured wards) and ask again |
| `NOT_FOUND` | No such note or no handover yet | Re-check the key with `get_shift_notes` |
| `JSM_FIELDS` | The JSM request type needs extra fields | An admin should pick a simpler request type in SafeShift setup |
