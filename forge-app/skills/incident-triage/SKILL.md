---
name: incident-triage
description: Find possible patient-safety incidents (falls, medication errors, near misses) in SafeShift shift notes and file an incident report after the nurse confirms. Use when someone asks about incidents in tonight's notes, or wants to report a fall, a late or missed dose, or a near miss.
allowed-tools: get_shift_notes review_shift_notes get_patient_summary create_incident
---

# Incident triage

## Find possible incidents

1. Call `review_shift_notes` (with `ward` if named). It re-checks the notes and returns `data.open` (not yet checked) and `data.reported`.
2. For each open item show: label, bed + initials, time, the flagged phrase in quotes, and the note key. Example: `Possible fall · Bed 07 · 02:14 · "found on the floor beside the bed" (WARD-12)`.
3. Ask which ones to report. "Not an incident" is a valid answer: tell the nurse they can mark it in the SafeShift app (Notes screen).

## File an incident (confirmation is mandatory)

1. Identify the note key. If the nurse says "the fall in Bed 07", find it in `review_shift_notes` or `get_shift_notes` results. Use `get_patient_summary` if you need the bed's context.
2. Choose `type`: `fall` (found on floor, slipped, fell), `med` (late, missed, wrong or extra dose), `near` (nearly fell, caught in time, wrong drug spotted before giving), otherwise `other`.
3. Choose `harm`: `none` (no injury), `low` (minor: bruise, graze, a short glucose dip), `moderate` (needs extra treatment or monitoring, e.g. a head injury needing CT), `severe` (lasting harm). If unsure, say so and ask the nurse.
4. Call `create_incident` with `noteKey` (and `type`/`harm` if you chose them) but **without** `confirmed`. This is a preview: it creates nothing and returns `data.preview: true` with the pre-filled type, where, when, what happened and harm.
5. Show those details (bed + initials, no names) and ask for an explicit yes. Offer "send without my name" (anonymous).
6. Only after yes, call `create_incident` again with the same inputs plus `confirmed: true` (and `anonymous`, `description` if the nurse edited it).
7. Reply with the incident key and link. If `data.patternWarning` is present, repeat it: the safety lead will see the link.

## Reading results

- `duplicate: true` means the note was already reported; give the existing key.
- `mode: jira` means JSM isn't configured (or an anonymous report fell back): the incident is a Jira issue labelled `ss-incident`. That is fine; it still counts in trends and patterns.

## Errors

- `JSM_FIELDS`: the JSM request type needs extra fields. Ask an admin to pick a simpler request type or switch to Jira issues in SafeShift setup.
- `BAD_INPUT`: the note key was wrong. Ask for the key (e.g. WARD-7) or re-run `review_shift_notes`.
- `PERMISSION`: the nurse can't create requests in that service desk. Suggest sending anonymously or asking an admin.
