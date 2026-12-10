# Prompt 01 — Environment setup (Node, Forge CLI, demo site, repo, Claude Code config)

> Paste everything below into **Claude Code** started in the `~/Desktop/safeshift` folder (run `/clear` first).

---

You are helping me (Richard, a nurse turned builder) set up my machine to build **SafeShift**, an Atlassian Forge app
for Codegeist 2026. I'm on **Linux (Ubuntu, apt)**. First read `prompts/PROJECT_CONTEXT.md` and
`prompts/REFERENCES.md` in full. Work step by step, explain each command in one line before running it, and **stop and
ask me** whenever a step needs me to do something in a browser or type a secret.

## Goal
At the end: Node.js 22 or 24 LTS via nvm, the Forge CLI installed and logged in, a Forge **demo site** with Jira,
Confluence, JSM and Rovo, a git repo at `~/Desktop/safeshift` with a safe `.gitignore`, the Forge MCP server connected
to Claude Code (`.mcp.json`), and `CLAUDE.md` with the project rules.

## Context (what exists now)
- `~/Desktop/safeshift/safeshift-app/` — the Pulse mockup (Vite 8 + React 19 + TS + Tailwind 4 + shadcn). If it is
  missing, unzip `prompts/safeshift-app.zip` into `~/Desktop/safeshift/` and make sure the folder is named
  `safeshift-app` (contains `package.json`, `src/`, `README.md`).
- `~/Desktop/safeshift/prompts/` — these prompts.
- Nothing else yet.

## Steps
1. **Check the folder.** `cd ~/Desktop/safeshift && ls`. Confirm `safeshift-app/` and `prompts/` exist (unzip if needed).
   Do **not** modify anything inside `safeshift-app/` — it's our read-only reference.
2. **Node via nvm** (Forge CLI needs Node **22.x (≥ 22.23.4) or 24.x (≥ 24.22.1)**; don't use apt's nodejs):
   ```bash
   sudo apt update && sudo apt install -y curl git unzip build-essential python3
   curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/master/install.sh | bash
   # then open a new terminal or: source ~/.bashrc
   nvm install 24 && nvm alias default 24 && nvm use 24
   node --version && npm --version
   corepack enable && corepack prepare pnpm@latest --activate && pnpm --version
   ```
   (The safeshift-app uses **pnpm**; the Forge backend uses **npm**.) Check the nvm install script URL against
   https://github.com/nvm-sh/nvm#installing-and-updating if it fails, and use the version tag shown there.
3. **Forge CLI** (never with sudo):
   ```bash
   unset NODE_ENV
   npm install -g @forge/cli@latest
   forge --version   # must print @forge/cli — NOT Foundry
   ```
   **PATH clash:** this machine has Foundry (`~/.foundry/bin/forge`, an Ethereum toolchain) earlier on `PATH`, so
   `forge` runs Foundry. Fix it by putting nvm's bin before `~/.foundry/bin` in `~/.bashrc` (or alias
   `forge="$(npm prefix -g)/bin/forge"`), open a new shell, and confirm `which forge` points into `~/.nvm/…`.
   Also: the current Node is 22.23.1, which is below the required 22.23.4, so do the `nvm install 24` step above.
   ```bash
   which forge
   ```
4. **API token + login — I do this myself.** Tell me to:
   - open https://id.atlassian.com/manage-profile/security/api-tokens → **Create API token with scopes** → name
     `forge-safeshift` → app **Forge** → keep the recommended scopes → copy it;
   - run `forge login` **in my own terminal** and paste the token there (not in chat).
   Then run `forge whoami` to confirm.
5. **Demo site with Rovo.** Free developer sites often don't show Rovo Chat, so use the Forge demo site:
   ```bash
   forge site provision
   ```
   It can take a while; Ctrl+C doesn't cancel it — re-run to see status (a "FAILED" status message has been reported
   even when the site was created; re-run to check). Write the site URL into `docs/DEV_NOTES.md` (create it).
   Then ask me to open the site and confirm: Jira loads and I can create an issue; Confluence loads at `/wiki`;
   **Rovo Chat** is available; Jira Service Management is available (Projects → Create → Service management).
   If `site provision` is unavailable or out of capacity: create a site at http://go.atlassian.com/cloud-dev
   instead and note that Rovo may be missing there.
6. **Git repo** at `~/Desktop/safeshift` (if not already one): `git init -b main`. Create `.gitignore`:
   ```gitignore
   node_modules/
   dist/
   build/
   .env
   .env.*
   *.log
   .DS_Store
   coverage/
   .forge/
   forge-app/static/safeshift/dist/
   safeshift-app/node_modules/
   safeshift-app/dist/
   safeshift-app/screenshots/*.png
   ```
   (We ignore the UI `dist/` because `forge deploy` uses the local build — we always build before deploying.)
7. **Forge MCP server for Claude Code** (live Forge docs). The repo already has `.mcp.json`:
   ```json
   { "mcpServers": { "forge": { "type": "http", "url": "https://mcp.atlassian.com/v1/forge/mcp" } } }
   ```
   Restart Claude Code, approve the project MCP server, and check `/mcp` shows `forge` as connected. Optionally,
   if `forge skills install --help` lists a Claude Code agent, install the Forge skills too
   (`forge skills install --agent <claude-code-name> --scope project`). Test by asking the MCP:
   "What is the manifest structure of the rovo:mcp module?"
8. **Project rules.** `CLAUDE.md` at the repo root already exists. Check it contains at least:
   ```md
   - Read prompts/PROJECT_CONTEXT.md before making architectural decisions.
   - Forge app lives in forge-app/; UI in forge-app/static/safeshift (pnpm); safeshift-app/ is read-only reference.
   - Logic in src/services; resolvers/actions are thin wrappers. Always keep a non-LLM fallback.
   - Sample data only: bed number + initials. Never real patient identifiers.
   - Keep the Pulse design (#06070B base, mint #2DF5B9, agent gradient, Geist fonts). Reuse shadcn components.
   - Minimal Forge scopes. Never commit secrets/.env/credentials. Never ask me to paste tokens in chat.
   - Before saying a step is done: pnpm build (UI), forge lint, forge deploy must pass.
   - When unsure about a Forge API, check the Forge MCP docs instead of guessing.
   ```
9. **Smoke-test the mockup** still builds on this machine: `cd safeshift-app && pnpm install && pnpm build`. (Only
   install/build — no code changes.) If TypeScript 7 / Vite 8 versions in its package.json fail to install, tell me
   the error; don't "fix" by editing safeshift-app.
10. Create `docs/DEV_NOTES.md` with: Node version, Forge CLI version, `forge whoami` user (name only), demo site URL
    and expiry date. No tokens.
11. First commit: `git add -A && git commit -m "Step 01: environment + repo setup"`.

## Acceptance checks
- `node --version` → v24.x (or v22.x); `pnpm --version` works; `forge --version` works; `forge whoami` shows my name.
- `forge site provision` prints a site URL; I can open Jira, Confluence (`/wiki`) and **Rovo Chat** there.
- `CLAUDE.md` exists; `/mcp` in Claude Code shows the `forge` server connected; `which forge` is the Atlassian CLI.
- `safeshift-app` builds with `pnpm build`.
- `git log` shows the first commit; `git status` clean; no token anywhere in the repo (`git grep -i token` shows only docs text).

## Don't
- Don't use `sudo` with npm or forge. Don't install Node from apt.
- Don't paste or store the API token anywhere in the repo or chat.
- Don't edit `safeshift-app/`.
- Don't create the Forge app yet (that's prompt 02).
