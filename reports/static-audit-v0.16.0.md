# Static audit v0.16.0

Scope: README and documentation publication pass.

## Fixed in this pass

- Rewrote `README.md` into a GitHub-first onboarding page with status, quickstart, checks, publishing, and troubleshooting sections.
- Added `docs/PUBLISHING.md` for the first public repository handoff.
- Added `docs/TROUBLESHOOTING.md` for common local setup, lockfile, Foundry/Anvil, cleanup, and release-gate failures.
- Reworked `docs/README.md` into a review path and complete docs map.
- Reworked `docs/SOURCES.md` to include explicit external references for x402, ERC-3009, Foundry, viem, GitHub repository hygiene, pnpm supply-chain settings, OWASP, Hono body limits, CodeQL, Dependency Review, Dependabot, and OpenSSF Scorecard.
- Added `scripts/audit-readme.mjs` and wired it into static/docs gates.

## Sandbox scope

Static audits and dependency-free TypeScript sanity checks can run in this sandbox. Full runtime proof still requires Node 20+, pnpm, Forge, Anvil, a generated `pnpm-lock.yaml`, and `pnpm final:local` on the developer machine.
