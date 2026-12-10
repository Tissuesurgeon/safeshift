# Prompt 02 — Create the Forge app and the manifest skeleton

> Run `/clear` in Claude Code (opened in `~/Desktop/safeshift`), then paste this prompt.

---

Read `prompts/PROJECT_CONTEXT.md` and `prompts/REFERENCES.md` first. Use the Forge MCP server to confirm any manifest
syntax you're unsure about — don't guess.

## Goal
Create `forge-app/`, a TypeScript Forge app with a **Custom UI `jira:globalPage`** (our main app) and a
**`jira:adminPage`** (setup + seeder later), one resolver function, Jira as the **required** product and Confluence as
**optional**. Deploy it and install it on my demo site so "SafeShift" shows under **Apps** in Jira and a tiny
placeholder page calls a resolver successfully.

## Context
- Prompt 01 is done: Node 24, pnpm, Forge CLI logged in, demo site URL in `docs/DEV_NOTES.md`.
- `safeshift-app/` is the Pulse mockup (reference only). We'll port it in prompt 03 — for now a placeholder UI is fine.

## Steps
1. **Create the app** from `~/Desktop/safeshift`:
   ```bash
   forge create
   ```
   Name: `safeshift`. Pick **Jira** → **Custom UI** → the **jira-global-page** template (if the CLI asks about a
   developer space, choose my default one). Then rename the created folder to `forge-app`
   (`mv safeshift forge-app`) — or create it in place if the CLI lets you choose the directory. Keep the generated
   `app.id` exactly as created.
2. **Convert the backend to TypeScript** (Forge bundles TS natively):
   - `forge-app/src/index.ts` exporting `handler` from `./resolvers`.
   - `forge-app/src/resolvers/index.ts` using `@forge/resolver`:
     ```ts
     import Resolver from '@forge/resolver';
     const resolver = new Resolver();
     resolver.define('ping', async ({ context }) => ({ ok: true, accountId: context.accountId, at: new Date().toISOString() }));
     export const handler = resolver.getDefinitions();
     ```
   - `forge-app/tsconfig.json` (strict, `module: "ES2022"`, `moduleResolution: "bundler"`, `target: "ES2022"`,
     `esModuleInterop: true`, `skipLibCheck: true`, `include: ["src"]`).
   - Dependencies: `npm i @forge/api @forge/resolver @forge/kvs` and `npm i -D typescript @types/node`.
     Add scripts to `forge-app/package.json`:
     ```json
     "scripts": {
       "typecheck": "tsc --noEmit",
       "build:ui": "pnpm --dir static/safeshift build",
       "deploy": "npm run build:ui && forge deploy",
       "lint": "forge lint"
     }
     ```
3. **Placeholder UI** at `forge-app/static/safeshift/` (it will be replaced by the Pulse app in prompt 03): a minimal
   Vite + React + TS app (`pnpm create vite@latest static/safeshift -- --template react-ts`), with
   `vite.config.ts` → `base: "./"`, build output `dist/`. Add `@forge/bridge`. `App.tsx` calls
   `invoke('ping')` and `view.getContext()` and shows "SafeShift is alive · module: <moduleKey> · account: <id>".
4. **Write the manifest** `forge-app/manifest.yml` (keep the real app id). Target shape:
   ```yaml
   modules:
     jira:globalPage:
       - key: safeshift-home
         resource: main
         resolver:
           function: resolver
         title: SafeShift
         layout: blank          # our Pulse UI draws its own top bar
     jira:adminPage:
       - key: safeshift-admin
         resource: main          # same bundle; App decides what to render from context.moduleKey
         resolver:
           function: resolver
         title: SafeShift setup
     function:
       - key: resolver
         handler: index.handler
   resources:
     - key: main
       path: static/safeshift/dist
       tunnel:
         port: 5173              # vite dev server, used by `forge tunnel`
   app:
     id: "ari:cloud:ecosystem::app/<KEEP-GENERATED-ID>"
     runtime:
       name: nodejs24.x
       memoryMB: 512
       architecture: arm64
     compatibility:              # decide this BEFORE the first install; it can't be flipped later with installs
       jira:
         required: true
       confluence:
         required: false
   permissions:
     scopes:
       - storage:app
     content:
       styles:
         - "unsafe-inline"       # Radix, Recharts and Sonner set inline style attributes
   ```
   Check with the Forge MCP docs that `layout: blank` is valid for Custom UI global pages and that adminPage accepts
   `resource` + `resolver`. Don't add `external.fetch` — SafeShift needs no outside network calls.
5. **Build, lint, deploy, install:**
   ```bash
   cd forge-app
   npm run build:ui
   forge lint
   forge deploy
   forge install --demo-site            # choose Jira when asked
   forge install --demo-site --product confluence   # connect the optional Confluence product (check exact flag with `forge install --help`)
   ```
   If `--product` isn't the right flag, use `forge install --help` and follow it. Note the result in `docs/DEV_NOTES.md`.
6. **Dev loop doc.** Add `forge-app/README.md` explaining: `pnpm --dir static/safeshift dev` + `forge tunnel` for hot
   reload (tunnel serves the UI from port 5173), `npm run deploy` for a real deploy, `forge logs` for logs, and that
   manifest changes need `forge deploy` (and scope changes need `forge install --upgrade`).
7. Commit: `Step 02: forge app skeleton (global page + admin page)`.

## Acceptance checks
- `forge lint` → no errors. `npm run typecheck` → no errors.
- In Jira on the demo site: **Apps → SafeShift (development)** opens a page showing "SafeShift is alive",
  module `safeshift-home`, and my account id (that means `invoke('ping')` worked).
- **Jira settings → Apps → SafeShift setup** (admin page) shows the same placeholder with module `safeshift-admin`.
- `forge tunnel` + `pnpm --dir static/safeshift dev` → editing `App.tsx` updates the page in Jira after refresh.
- `admin.atlassian.com → your site → Connected apps` lists SafeShift for Jira (and Confluence if connected).

## Don't
- Don't change `app.id`. Don't commit `.env` or credentials.
- Don't add scopes beyond `storage:app` yet.
- Don't add Rovo/LLM/trigger modules yet — later prompts add them one at a time so problems are easy to find.
