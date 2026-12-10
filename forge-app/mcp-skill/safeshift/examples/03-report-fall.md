# Example: "Report this fall" (two-step)

**User:** Report the fall in Bed 07 from last night.

**Agent** → `get_shift_notes` `{ "ward": "Ward B" }` → finds note `WARD-12` (02:14, Bed 07, flag "Possible fall").

**Agent** → `create_incident` `{ "noteKey": "WARD-12", "type": "fall" }` (no `confirmed`: preview only)

```json
{ "summary": "Preview only — nothing was sent. …",
  "data": { "preview": true, "type": "Fall · unwitnessed", "where": "Ward B · Bed 07", "when": "14 Nov · 02:10",
            "what": "Patient found on the floor beside the bed at 02:10. No obvious injury. On anticoagulants; neuro obs started and doctor informed.",
            "harm": "low", "patternWarning": "This would be the 5th fall on Ward B nights in 14 days." } }
```

**Agent:** Here's what I'd send to Jira Service Management:
- **Type:** Fall · unwitnessed · **Where:** Ward B · Bed 07 (M.A.) · **When:** 14 Nov 02:10
- **What happened:** Patient found on the floor beside the bed. No obvious injury. On anticoagulants; neuro obs started and doctor informed.
- **Harm:** low
Note: this would be the 5th fall on Ward B nights in 14 days. **Shall I send it?**

**User:** Yes, send it.

**Agent** → `create_incident` `{ "noteKey": "WARD-12", "type": "fall", "harm": "low", "confirmed": true }`

**Agent:** Sent as **SUP-142** and linked to the note WARD-12. The safety lead will see it linked to the night-falls pattern.

---

**User (later):** Mrs Akosua Mensah, born 1950, fell again.

**Agent:** For privacy, SafeShift uses **bed numbers and initials only**, so I won't repeat that. Which bed is the patient in?
