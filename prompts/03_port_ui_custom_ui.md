# Prompt 03 — Port the Pulse UI into Forge Custom UI (no redesign)

> Run `/clear` in Claude Code (opened in `~/Desktop/safeshift`), then paste this prompt.

---

Read `prompts/PROJECT_CONTEXT.md` first, then read `safeshift-app/README.md` **in full** (especially "Design tokens →
Atlassian design tokens" and "Forge Custom UI notes"), `safeshift-app/src/App.tsx`, `src/main.tsx`,
`src/store/flow.ts`, `src/lib/theme.ts`, `src/lib/actions.ts`, `src/index.css`, `src/styles/effects.css`,
`vite.config.ts` and `index.html`.

## Goal
Replace the placeholder in `forge-app/static/safeshift/` with the **real Pulse app** copied from `safeshift-app/`, so all
six screens (overview, notes, incident sheet, handover, published, lead), the Command bar (Ctrl/⌘K), the floating agent
panel and the **N** shortcut run **inside Jira** as a Custom UI resource — still on sample data. It must look the same
as the mockup. It must also still run standalone with `pnpm dev` (outside Jira) so I can iterate on the UI quickly.

## Context
- `forge-app/` exists (prompt 02) with `jira:globalPage` `safeshift-home` and `jira:adminPage` `safeshift-admin`, both
  using resource `main` → `static/safeshift/dist`, tunnel port 5173, `content.styles: unsafe-inline`.
- The mockup's structure: `src/App.tsx` (shell: TopBar, FlowBar, screen by route, IncidentSheet, CommandBar, AgentPanel,
  Toaster), `src/store/flow.ts` (useSyncExternalStore + hash routing: `#overview #notes #handover #published #lead`,
  deep links `?sheet= ?cmd= ?panel= ?gen= ?reported= ?theme=`), `src/data/types.ts` + `src/data/sample.ts`
  (beds + initials only), `src/lib/{actions,severity,theme,utils}.ts`, components in
  `src/components/{ui,common,shell,overview,notes,incident,handover,published,lead,agent}`.
- Stack: Vite 8, React 19, TS 7, Tailwind 4 (`@tailwindcss/vite`), shadcn (style `radix-nova`, `radix-ui`), Recharts 3.8,
  cmdk, Sonner, lucide-react, `@fontsource-variable/geist` + `geist-mono` (bundled — no CDN). `base: "./"` already set,
  vendor chunks split (react / charts / radix / vendor).

## Steps
1. **Copy, don't rewrite.** Delete the placeholder contents of `forge-app/static/safeshift/` and copy `safeshift-app/`
   into it **excluding** `node_modules/`, `dist/`, `screenshots/`. Keep `components.json`, `.oxlintrc.json`,
   `scripts/shoot.py`. Set `"name": "safeshift-ui"` in its package.json. `pnpm install` there.
2. **Add deps:** `pnpm add @forge/bridge @tanstack/react-query`.
3. **Vite config:** keep `base: "./"`, alias `@`, vendor chunking. Add `server: { port: 5173, strictPort: true }` and
   `build: { outDir: "dist", assetsDir: "assets", sourcemap: false }`. Confirm no inline `<script>` ends up in
   `dist/index.html` (Forge CSP blocks inline scripts; inline *styles* are allowed by our manifest).
4. **Forge detection + context** — create `src/lib/forge.ts`:
   - `export async function getForgeContext()` → calls `view.getContext()` from `@forge/bridge` with a 1.5 s timeout;
     returns `null` when not inside Atlassian (standalone `pnpm dev`). Cache the promise.
   - `export const inForge = () => …` (sync flag after first resolve).
5. **Theme bridging** (Jira controls light/dark inside Forge):
   - In `src/index.css` change the dark variant to support both the old class and Forge's attribute:
     `@custom-variant dark (&:is(.dark *, [data-color-mode="dark"] *));` and change the dark token block selector from
     `.dark { … }` to `.dark, [data-color-mode="dark"] { … }` (and the `html.dark` color-scheme rule likewise).
     **Keep every Pulse hex value** — the Pulse look is the design judges will see.
   - Add an **optional** "Match Jira colours" palette: a block `[data-ss-palette="atlassian"] { … }` that points the
     shadcn/SafeShift variables at Atlassian tokens with the Pulse value as fallback, exactly as in the README table
     (e.g. `--background: var(--ds-surface, #06070B); --card: var(--ds-surface-raised, …); --sev-critical: var(--ds-background-danger-bold, …)`).
     Mint brand and the agent gradient stay custom. Default palette = Pulse.
   - Rewrite `src/lib/theme.ts`: if in Forge → `await view.theme.enable()` (it sets `data-color-mode` on `<html>` and
     loads `--ds-*` vars) and stop toggling `.dark`; otherwise keep the current localStorage/`.dark` behaviour so
     standalone dev and `?theme=light` still work. Hide the theme toggle button in `TopBar` when in Forge.
   - `index.html`: keep `class="dark"` as the pre-JS default to avoid a white flash; title "SafeShift".
6. **Module switch in `App.tsx`:** read `context.moduleKey` once. `safeshift-admin` → render a placeholder
   `AdminScreen` (new file `src/components/admin/AdminScreen.tsx`, Pulse-styled card "Setup coming in step 04");
   anything else → the existing shell. Keep hash routing (`flow.ts`) as is — it works inside the iframe.
7. **Iframe layout:** make sure `html, body, #root` have the Pulse background and full height. Verify the **Sheet,
   Dialog, Command bar, agent panel and Sonner toasts** are visible inside the iframe (fixed overlays). If the global
   page iframe grows to content height and overlays end up off-screen, make the app scroll inside the iframe
   (`html, body { height: 100%; } #root { height: 100%; overflow: auto; }`) and re-test.
8. **Fonts/CSP check:** after `pnpm build`, `grep -rn "googleapis\|https://" dist/ | grep -v sourceMappingURL` must not
   show any external asset URL. Fonts must load from `./assets/*.woff2`.
9. **Sample-data badge:** keep the existing "sample data" tag visible (we'll swap data in later steps).
10. Build + deploy: `cd forge-app && npm run deploy`. Test in Jira. Also run `pnpm --dir static/safeshift dev` +
    `forge tunnel` and confirm hot reload works through the tunnel (if Vite HMR's websocket can't connect through the
    tunnel, a page refresh is fine — note it in `forge-app/README.md`).
11. Commit: `Step 03: Pulse UI ported to Forge Custom UI`.

## Acceptance checks
- In Jira (**Apps → SafeShift**): the overview looks like the mockup — near-black background (Jira in dark mode),
  mint accents, Geist font, readiness ring, KPIs, patients ranked by risk.
- Stepper + **N** key move overview → notes → handover → published; Nurse/Safety lead tabs switch to the lead screen.
- "Report in one tap" opens the incident **Sheet** fully visible; **Ctrl/⌘K** opens Ask SafeShift; toasts appear.
- Switch Jira to light theme (profile → Theme): SafeShift follows to the Pulse light theme without reload glitches.
- Browser devtools console in the iframe: **no CSP errors**, no 404s for fonts/chunks.
- `pnpm build` and `pnpm typecheck` pass in `static/safeshift`; `forge lint` passes.
- Standalone: `pnpm --dir forge-app/static/safeshift dev` → http://localhost:5173 still shows the app with sample data.
- Jira settings → Apps → **SafeShift setup** shows the admin placeholder.

## Don't
- Don't redesign, restyle, or swap components. Same screens, same tokens, same copy.
- Don't edit `safeshift-app/` (it's the reference).
- Don't load anything from a CDN; don't add `external` permissions.
- Don't remove the standalone mode — later steps use mock data when not in Forge.
