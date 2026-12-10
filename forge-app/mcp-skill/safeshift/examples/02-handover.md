# Example: "Give me last night's handover"

**User:** Use SafeShift to get the handover for Ward B.

**Agent** → `get_handover` `{ "ward": "Ward B" }`

```json
{ "summary": "\"Handover · Ward B · Night · 13→14 Nov 2026\" was published by Richard F.",
  "data": { "title": "Handover · Ward B · Night · 13→14 Nov 2026", "url": "https://<site>.atlassian.net/wiki/spaces/WARD/pages/…",
            "text": "Ward B handover · Night → Day\n…\nSAFETY ALERT\n4 falls on Ward B in 14 days, on night shift. …\nPATIENTS TO WATCH\n- Bed 07 M.A. (critical): …" } }
```

**Agent:**
**Safety alert:** 4 falls on Ward B nights in 14 days — offer toileting rounds at 01:00 and 03:00.
**Patients to watch**
- 🔴 Bed 07 · M.A. — unwitnessed fall at 02:10, on anticoagulants → neuro obs hourly until 08:00
- 🟠 Bed 12 · K.O. — NEWS2 3 → 6 overnight → doctor review on the morning round

Full page: Handover · Ward B · Night · 13→14 Nov 2026 (Confluence link).
