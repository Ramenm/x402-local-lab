# Summary

Project: `local-x402-agent-payments-lab`
Version: `0.16.0`

## What is inside

```txt
apps/api                 HTTP API with /free and /premium
apps/agent               CLI demos for header flow and local Anvil flow
apps/facilitator         optional local HTTP facilitator service
packages/shared          x402-style headers, payload types, resource binding, EIP-712 helpers
packages/facilitator     memory facilitator and local Anvil MockUSDC facilitator
contracts                ERC-3009-shaped MockUSDC and Solidity tests
scripts                  checks, simulation, cleanup, evidence publishing
docs                     slim documentation and evidence templates
evals                    regression scenario JSONL files
```

## Main commands

```bash
pnpm simulate:headers
pnpm simulate:local
pnpm simulate:local:clean
pnpm simulate:clean:dry-run
pnpm simulate:clean
pnpm final:local
pnpm release:readiness
```

## Current decision

Ready for slim package handoff. Full local showcase is confirmed only after `pnpm final:local` passes on a machine with Node 20+, pnpm, Forge, and Anvil.

## Bug-hunt hardening pass

Version `0.16.0` extends the bug-hunt regression pass with decoded-size-limited Base64 JSON handling, fatal UTF-8 validation, normalized malformed-payload errors, JSON-serialization guards, protocol-relative/fragment/duplicate-query/whitespace resource rejection, pre-hash and agent-side PaymentRequirement validation, exact unexpected-field rejection, strict demo env validation, stronger RPC secret scanning, safer durable nonce-store failure and external-persistence semantics, oversized nonce-store snapshot rejection, declared/actual facilitator JSON body caps, facilitator content-type enforcement, supported-network metadata validation, no-store/nosniff headers, CodeQL security-extended scanning, Dependency Review PR checks, OpenSSF Scorecard SARIF publishing, Dependabot metadata, checkout `persist-credentials: false`, least-privilege CI permissions, facilitator `Transfer-Encoding` rejection, malformed `Content-Length` structured errors, stricter local Anvil RPC URL origins, workflow timeouts, workflow concurrency, and workflow-safety audit checks.


Version `0.16.0` aligns implementation and audit claims by adding percent-encoded control-character resource rejection, TRACE/CONNECT method rejection, bytes32 validation for optional supplied hashes, MockUSDC verifyingContract validation, stricter onchain facilitator private-key/timeout validation, and zero private-key rejection in demos.


Version `0.16.0` also adds lockfile importer validation so a committed `pnpm-lock.yaml` must include the root workspace plus apps and packages importers.


Version `0.16.0` also updates Hono package pins and adds a Hono dependency floor in `scripts/audit-dependency-policy.mjs` so known vulnerable older Hono package versions cannot pass static gates.


Version `0.16.0` adds a final pre-publication pass: the package manager pin moves to `pnpm@10.33.2`, `pnpm-workspace.yaml` now records supply-chain guardrails (`minimumReleaseAge: 1440`, `blockExoticSubdeps: true`, `engineStrict: true`, and an explicit `allowBuilds` entry for `esbuild`), and resource helper functions now reject surrounding whitespace instead of silently trimming before hashing/signing.

## 0.16.0 final pre-publish delta

Version `0.16.0` closes a validation-order gap found in the final sandbox review: canonical payment requirement hashing now validates bytes32/address/timeout fields before normalization, and facilitator requirement validation rejects malformed addresses before computing the payment requirement hash. Regression tests and audit markers were added for both paths.


## 0.16.0 documentation publication pass

Version `0.16.0` improves the public GitHub handoff: README now has a reviewer-friendly status and quickstart layout, docs include publishing and troubleshooting guides, sources use explicit external links, and `scripts/audit-readme.mjs` keeps README/docs UX markers checkable in static and final gates.
