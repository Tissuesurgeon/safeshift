---
name: shift-handover
description: Draft, review and publish a nursing shift handover for a ward from SafeShift notes, tasks, incidents and approved safety alerts. Use when a nurse asks to write, show, check or publish the handover, or asks what the next shift needs to know.
allowed-tools: get_shift_notes draft_handover publish_handover get_handover
---

# Shift handover

## Steps

1. If the nurse only wants to know what happened, call `get_shift_notes` (with `ward` if they named one) and summarise. Stop there.
2. To write the handover, call `draft_handover` with the ward (and `shiftDate` only if they asked for a past shift).
3. Show the draft using `data.text`, in this order: Safety alerts → Patients to watch → Tasks for the day team → Incidents reported this shift. Keep each patient to one line: `Bed 07 · M.A. · 🔴 critical: summary → next action`.
4. Ask: "Shall I publish this to Confluence?" Do **not** publish without a clear yes.
5. On yes, call `publish_handover` with the same ward. Reply with the page title and the link from `links`.
6. To show an existing handover, call `get_handover`. If `data.published` is false, offer to draft one.

## Reading results

- `data.source` = `llm` means the patient summaries were written by AI from the notes; `template` means they were built from rules (AI unavailable). Mention "built from your notes" in the template case.
- `inApp: true` from `publish_handover` means Confluence isn't connected: the handover is saved in SafeShift and the day team reads it there.
- Publishing again for the same shift updates the same Confluence page (a new version), not a duplicate.

## Errors

- `NOT_CONFIGURED`: SafeShift isn't set up. Ask a Jira admin to open Jira settings → Apps → SafeShift setup.
- `BAD_INPUT` with `validValues`: the ward name wasn't recognised. List the valid wards and ask which one.
- `NOT_FOUND` on publish: there is no draft yet. Call `draft_handover` first.
- `PERMISSION`: the nurse can't write to the Confluence space. Suggest asking a space admin.
