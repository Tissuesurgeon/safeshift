---
name: safety-patterns
description: Explain ward safety trends and the safety patterns SafeShift has spotted (for example a rise in night-shift falls), using incident counts by type, ward and shift. Use when a safety lead or nurse asks about trends, hotspots, patterns or whether something is getting worse.
allowed-tools: get_ward_safety_trends list_safety_patterns
---

# Safety patterns

## Steps

1. For "what's happening" questions, call `get_ward_safety_trends` (`ward` optional, `days` default 30; use 14 for "recently", 90 for "this quarter").
2. For patterns, call `list_safety_patterns` (optionally `status`: `needs-review`, `in-handovers`, `watching`).
3. Answer in this shape: one sentence with the headline number, then up to 3 hotspots as `type · ward · shift: count`, then the patterns with their status.

## Interpreting

- A pattern is flagged when the last 14 days have at least 3 incidents of one type on a ward + shift and at least twice the usual rate (`baseline` = usual count per 14 days over the previous ~12 weeks). Small numbers can swing: say "worth a look", not "proven".
- `needs-review`: waiting for the safety lead. `in-handovers`: approved; the alert appears at the top of that ward's handovers. `watching`: the safety lead is keeping an eye on it without alerting.
- Night vs day split helps: say which shift dominates.

## Rules

- You cannot approve, dismiss or edit patterns. If asked, explain that the safety lead does it in the SafeShift app (Safety lead → Patterns).
- Don't speculate about individual staff. Talk about systems (staffing, rounding, bed rails, medication timing).
- Mention once if the data is sample data.

## Errors

- `NOT_CONFIGURED`: SafeShift isn't set up yet.
- `BAD_INPUT` with `validValues`: unknown ward; list the valid wards.
