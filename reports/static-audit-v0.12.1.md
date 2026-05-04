# Static audit v0.12.1

Date: 2026-05-04

This report records the sandbox checks executed for the packaged `v0.12.1` archive. It is not a runtime proof; the full runtime proof still requires Node 20+, pnpm, Forge, and Anvil.

## Changes covered

```txt
- Facilitator HTTP API rejects Transfer-Encoding before JSON parsing.
- Facilitator HTTP API returns structured invalid Content-Length errors.
- Local Anvil demo RPC URLs require loopback origin + explicit TCP port + no path/query/fragment.
- CI, CodeQL, Dependency Review, and OpenSSF Scorecard workflows include timeout-minutes and concurrency.
- Checkout steps use persist-credentials: false.
- Release automation audit now checks for unsafe workflow patterns, Dependency Review markers, and Scorecard markers.
```

## Commands passed in this sandbox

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

## Additional dependency-free TypeScript sanity check

A temporary external shim was used because npm dependencies are not installed in the sandbox:

```txt
tsc -p /tmp/local-x402-tsconfig.json --noEmit
```

Result:

```txt
external stub TypeScript check ok
```

## Intentional blockers still active

```txt
node scripts/check-lockfile.mjs --strict  -> fails because pnpm-lock.yaml is missing
node scripts/git-readiness.mjs --strict   -> fails because pnpm-lock.yaml and .git are missing in the zip
node scripts/preflight.mjs                -> fails in this sandbox because Node 20+, pnpm, forge, and anvil are unavailable
```

These blockers are expected for the zip package. Generate `pnpm-lock.yaml` and run `pnpm final:local` on a developer machine before making a full runtime-proof release claim.
