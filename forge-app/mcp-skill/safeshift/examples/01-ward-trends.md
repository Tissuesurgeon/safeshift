# Example: "What's happening on Ward B?"

**User:** What's happening on Ward B this month?

**Agent** → `get_ward_safety_trends` `{ "ward": "Ward B", "days": 30 }`

```json
{ "summary": "9 incidents on Ward B in the last 30 days (7 at night, 2 by day). Biggest hotspot: Fall · Ward B · night (5). (This is sample data.)",
  "data": { "total": 9, "byShift": { "night": 7, "day": 2 },
            "hotspots": [{ "label": "Fall · Ward B · night", "count": 5 }, { "label": "Near miss · Ward B · night", "count": 1 }],
            "sample": true } }
```

**Agent** → `list_safety_patterns` `{}`

**Agent:** Ward B had **9 incidents in the last 30 days, 7 of them at night**. The hotspot is **night-shift falls (5)**: SafeShift flagged it as a pattern (4 in 14 days, usually under 1) and the safety lead has added an alert to night handovers. This is sample data.
