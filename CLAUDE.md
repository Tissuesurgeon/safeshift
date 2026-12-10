# SafeShift: project rules (Forge app for Codegeist 2026)

- Read `prompts/PROJECT_CONTEXT.md` before making architectural decisions. Prompts in `prompts/` are run one at a time, with `/clear` between steps.
- The Forge app lives in `forge-app/` (backend: npm). The UI lives in `forge-app/static/safeshift` (pnpm). `safeshift-app/` is a read-only reference: never edit it.
- Logic goes in `src/services`. Resolvers, Rovo actions and MCP tools are thin wrappers. Always keep a non-LLM fallback.
- Sample data only: bed number + initials. Never real patient identifiers.
- Keep the Pulse design (#06070B base, mint #2DF5B9, agent gradient, Geist fonts). Reuse the shadcn components; do not redesign.
- Minimal Forge scopes. Never commit secrets, `.env` or credentials. Never ask the user to paste tokens into chat: they run `forge login` themselves (`! forge login`).
- Before saying a step is done: `pnpm build` (UI), `forge lint` and `forge deploy` must all pass.
- When unsure about a Forge API, check the Forge MCP docs (`forge` server in `.mcp.json`) instead of guessing.
- PATH note: `~/.foundry/bin/forge` (Foundry, Ethereum) shadows the Atlassian Forge CLI. Make sure `forge --version` prints `@forge/cli` before running Forge commands.
