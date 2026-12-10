# Prompt 14 — Testing and hardening (errors, empty, loading, permissions, security, performance)

> Run `/clear` in Claude Code (opened in `~/Desktop/safeshift`), then paste this prompt. This is the last feature-touching step before the
> **feature freeze (Wed 16 Dec 23:59)** — after this, bug fixes only.

---

Read `prompts/PROJECT_CONTEXT.md` and `docs/ARCHITECTURE.md`, then scan the whole `forge-app/` (manifest, `src/`,
`static/safeshift/src/`). If the Forge AI plugin skills are installed, use **forge-app-review** and
**forge-security-review** guidance from them.

## Goal
Make SafeShift feel solid when a judge clicks around on a fresh site: no blank screens, no raw errors, no dead
buttons, correct permissions, safe data handling, sensible performance and cost.

## Steps
1. **Inventory every screen and module** (global page, admin page, issue panel, Rovo actions, MCP tools, triggers,
   consumer) and list in `docs/TEST_PLAN.md` the states each must handle: loading, empty, error, not configured,
   no permission, AI unavailable, Confluence not connected, JSM not configured, Rovo not enabled.
2. **UI states:** make sure each screen has skeletons (shimmer), a friendly empty state, and an error card with
   `hint` + Retry. Buttons show a spinner and are disabled while a mutation runs; double-clicks can't double-submit.
   All toasts use the existing Sonner styles. Keyboard: N / Ctrl⌘K don't fire while typing; Esc closes overlays;
   focus returns to the trigger after closing the Sheet/Dialog.
3. **Backend robustness:** every resolver/action wraps errors with `toUserError`; Jira/Confluence non-2xx responses
   are mapped to codes (`NO_PERMISSION`, `NOT_FOUND`, `RATE_LIMITED`, `PRODUCT_NOT_CONNECTED`); 429 → one retry
   with backoff; JQL pagination tested with > 100 items; idempotency on incident create, handover publish, seeding.
4. **Permissions & security:**
   - Server-side checks: admin for setup/seed; safety lead for pattern approval; `asUser()` for user actions.
   - No secrets anywhere; `git grep -nE "(api[_-]?token|password|secret|ATATT)"` is clean.
   - Escape everything rendered into Confluence storage format; no `dangerouslySetInnerHTML` in the UI except the
     existing safe `RichText` (bold-only) — audit it.
   - Identifier guard: notes/incidents reject names/DOB/hospital-number patterns (tests exist from prompt 05 — extend).
   - Logs: no note text, no descriptions, no accountIds in logs (keys + counts + timings only).
   - Scopes: list each scope in `docs/ARCHITECTURE.md` with *why*; remove any unused scope.
   - Run `forge lint`, and if available the FSRT / forge-security-review checks; fix findings.
5. **Performance & cost:** one bundle call per screen; React Query caching; KVS caches for the lead dashboard and
   learning summary; LLM calls only where they add value (detection batch, handover cards, pattern copy, learning
   summary, Ask) with token caps; scheduled trigger hourly (not fiveMinute). Check bundle sizes after `pnpm build`
   (no chunk > 500 kB) and the iframe loads in < 3 s on the demo site.
6. **Automated tests:** make sure `npm test` (backend Vitest) covers: rules detection, phrase guard, pattern maths,
   trend maths, storage-format escaping, identifier guard, DTO mapping. Add a UI smoke test script (Playwright, using
   the existing `scripts/shoot.py` approach in standalone mock mode) that visits every route and fails on console
   errors — run it with `pnpm build && pnpm preview`.
7. **Manual test run** — walk through `docs/TEST_PLAN.md` on the demo site as (a) admin, (b) a second non-admin
   user (invite a test user to the site), (c) with Confluence disconnected (temporarily remove it in Connected apps,
   or simulate), (d) with JSM set to Jira mode. Record pass/fail in the plan.
8. **Fresh-site rehearsal:** uninstall from the demo site (`forge uninstall`), reinstall, run setup + seeder from
   scratch, and time it (target < 3 minutes to a working demo). Fix anything that needed manual poking.
9. Commit: `Step 14: hardening, tests, security review`. Tag: `git tag v0.9-freeze`.

## Acceptance checks
- `npm test` green; typechecks green; `pnpm build` green; `forge lint` clean; UI smoke script passes (0 console errors).
- TEST_PLAN.md all pass (or known issues listed with workarounds).
- Fresh install → setup → seed → full demo flow works in < 3 minutes.
- A non-admin, non-lead user can use the nurse flow but can't seed or approve.

## Don't
- Don't add features. Don't restyle. Don't raise scheduled-trigger frequency.
- Don't silence errors by swallowing them — show a friendly message and log a code.
