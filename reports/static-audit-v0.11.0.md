# Static audit v0.11.0

Date: 2026-05-04

This report records the sandbox checks that were executed for the packaged `v0.11.0` archive. It is not a runtime proof; the full runtime proof still requires Node 20+, pnpm, Forge, and Anvil.

## Passed in sandbox

```txt
node scripts/doctor.mjs
node scripts/check-lockfile.mjs
node scripts/check-no-secrets.mjs
node scripts/check-versions.mjs
node scripts/check-doc-links.mjs
node scripts/audit-docs.mjs
node scripts/audit-protocol-hardening.mjs
node scripts/audit-sensitive-functionality.mjs
node scripts/audit-bughunt-regressions.mjs
node scripts/audit-release-automation.mjs
node scripts/audit-evals.mjs
node scripts/audit-package-contents.mjs
node scripts/audit-clean-state.mjs
node scripts/audit-cleanup-safety.mjs
node scripts/audit-final-readiness.mjs
node scripts/check-english-only.mjs
node scripts/showcase-check.mjs
node scripts/git-readiness.mjs
node scripts/audit-package-contents.mjs --strict-package
find scripts -name '*.mjs' -print0 | xargs -0 -n1 node --check
```

## Additional syntax/type sanity check

A temporary external TypeScript stub configuration was used in the sandbox to check the changed TypeScript source and test files without downloading dependencies. This is only a dependency-free sanity check and does not replace `pnpm typecheck`.

```txt
tsc -p /tmp/local-x402-tsconfig.json
```

## Expected strict blockers before publishing

```txt
node scripts/check-lockfile.mjs --strict   # fails until pnpm-lock.yaml exists
node scripts/git-readiness.mjs --strict    # fails inside the ZIP because .git and pnpm-lock.yaml are absent
node scripts/preflight.mjs                 # fails in this sandbox because Node 20+, pnpm, forge, and anvil are unavailable
```

## Required local release proof

```bash
corepack enable
corepack prepare pnpm@10.33.2 --activate
pnpm install
pnpm final:local
pnpm package:audit:strict
pnpm git:readiness:strict
```
