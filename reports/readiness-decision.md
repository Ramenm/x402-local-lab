# Readiness decision

Version: `0.16.0`

Decision: ready for local developer runtime verification.

The package is intentionally slim. It keeps code, tests, configs, evals, core docs, scripts, and templates. It excludes generated simulation evidence, run JSON, dependencies, build artifacts, caches, private env files, logs, and `.git` metadata.

Run:

```bash
pnpm final:local
```

Passing result means:

```txt
static checks pass
JS tests pass
Solidity tests pass
header flow works
Anvil MockUSDC simulation works
run history is audited
generated artifacts are cleaned
failed simulation cleanup path has static coverage
clean-state audit passes
```

## Bug-hunt hardening note

Version `0.16.0` strengthens validation, replay-safety, facilitator HTTP input handling, agent-side requirement validation, strict resource/request field handling, durable nonce-store safety, request-size/header parsing safety, and release automation, and dependency-review PR workflow checks. It does not change the production status: this remains a local educational showcase. CI, Docker, and release readiness require a committed `pnpm-lock.yaml`; generate it on a machine where Corepack can activate pnpm.


Version `0.16.0` restores the exact dependency-specifier gate after the workflow-safety pass and keeps the package release-blocked until a real `pnpm-lock.yaml` and runtime gate are produced locally.


## Implementation/audit alignment

Version `0.16.0` closes the last static implementation gaps found in the sandbox pass: resource binding now enforces percent-encoded control-character rejection and TRACE/CONNECT rejection in code, optional hashes are validated before comparison, MockUSDC domains validate the verifying contract address, and onchain/demo private-key handling rejects malformed or zero keys.


Version `0.16.0` also adds lockfile importer validation so a committed `pnpm-lock.yaml` must include the root workspace plus apps and packages importers.


Version `0.16.0` also updates Hono package pins and adds a Hono dependency floor in `scripts/audit-dependency-policy.mjs` so known vulnerable older Hono package versions cannot pass static gates.


## 0.16.0 pre-publication delta

Version `0.16.0` upgrades the pinned project package manager to `pnpm@10.33.2`, adds pnpm 10 supply-chain guardrails in `pnpm-workspace.yaml`, and hardens resource helpers so surrounding whitespace is rejected before canonicalization/hashing. This does not remove the release blocker: a real `pnpm-lock.yaml` and `pnpm final:local` runtime proof are still required on the developer machine.

## 0.16.0 readiness delta

Version `0.16.0` is the final pre-publish hardening pass in this sandbox. It preserves the `pnpm@10.33.2` supply-chain policy and adds stable pre-hash requirement validation in the shared hashing layer and facilitator verifier.


## 0.16.0 documentation publication pass

Version `0.16.0` improves the public GitHub handoff: README now has a reviewer-friendly status and quickstart layout, docs include publishing and troubleshooting guides, sources use explicit external links, and `scripts/audit-readme.mjs` keeps README/docs UX markers checkable in static and final gates.
