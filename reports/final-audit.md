# Final audit

Version: `0.16.0`

## Facts

```txt
[x] The project contains API, agent, shared, facilitator, contracts, tests, evals, scripts, and slim docs.
[x] Generated runtime files are ignored and removable.
[x] Simulations can be run in persistent or clean/ephemeral mode.
[x] Clean/ephemeral mode attempts cleanup even if the simulation fails midway.
[x] Runtime evidence publishing fields now match the Anvil history writer.
[x] Evidence writer/auditor path was smoke-tested with synthetic safe run-history.
[x] Real-money and testnet flows are templates only.
[x] Docker/devcontainer scaffolding is included for reviewer setup.
[x] Optional local facilitator HTTP service exposes /verify and /settle.
[x] MockUSDC uses ERC-3009 from/to typed-data field names and standard v/r/s settlement call shape.
[x] Method+URL resource binding and payment requirement hashing are implemented.
[x] Release readiness now has an explicit pnpm-lock.yaml guard.
[x] Bug-hunt hardening added strict eip155 parsing, uint256 bounds, canonical and size-limited base64, fatal UTF-8 decoding, protocol-relative path rejection, and safer resource URL validation.
[x] FileNonceStore validates persisted replay keys, writes through an atomic temp-file rename, and does not mark a nonce used if durable flush fails.
[x] Onchain facilitator verification checks configured chain and already-used onchain authorization state.
[x] Cleanup traversal now avoids root and nested node_modules/.pnpm-store paths unless dependency cleanup is explicitly requested.
[x] Docker builds are now lockfile-strict instead of falling back to non-frozen installs.
[x] PaymentRequirement creation validates config before resource/requirement hashing.
[x] Demo runtime env values are validated before server, Anvil, or settlement setup.
[x] Standalone facilitator POST endpoints enforce JSON content types, bounded UTF-8 stream reads, malformed UTF-8 rejection, and body-size caps.
[x] Agent-side signing refuses malformed PaymentRequirement challenges before creating signatures.
[x] Durable nonce-store lookups observe externally persisted keys; writes merge the latest on-disk snapshot and use random temporary file names before atomic rename.
[x] Secret scanner treats non-local RPC URLs in private env files as possible secrets.
[x] Resource binding now rejects URL fragments, duplicate query parameter keys, unsafe MIME types, and unexpected PaymentRequirement fields.
[x] Facilitator verification rejects unexpected payment/payload/authorization/request fields before signature recovery.
[x] Standalone facilitator metadata validates/deduplicates supported networks and emits no-store/nosniff response headers.
[x] Release automation includes least-privilege CI permissions, checkout `persist-credentials: false`, CodeQL JavaScript/TypeScript security-extended scanning, Dependency Review PR checks, OpenSSF Scorecard SARIF publishing, and Dependabot metadata.
[x] Standalone facilitator POST endpoints reject `Transfer-Encoding` and malformed `Content-Length` before JSON parsing.
[x] Local Anvil demo RPC URLs require explicit loopback ports and reject path/query/fragment components.
[x] CI and CodeQL workflows include timeout-minutes, concurrency, and release-audit guards for unsafe workflow patterns.
[x] The project pins `pnpm@10.33.2` and records pnpm 10 supply-chain guardrails in `pnpm-workspace.yaml`.
[x] Resource helper functions reject surrounding whitespace instead of silently trimming resource methods or targets before hashing/signing.
```

## Remaining proof

```txt
[ ] pnpm-lock.yaml generated and committed
[ ] pnpm final:local on the developer machine
[ ] optional Base Sepolia smoke test
[ ] optional mainnet micro-payment through production facilitator only
```

## Decision

Ready as a local educational showcase package. Not production-ready and not mainnet-ready.


## 0.16.0 pre-publication hardening

The final static pass moved the package-manager pin to `pnpm@10.33.2`, added pnpm 10 supply-chain guardrails, and hardened resource helper functions so methods and targets reject surrounding whitespace instead of being silently trimmed before canonicalization. Regression tests and audit markers cover this alongside the previous percent-encoded control-character, TRACE/CONNECT, bytes32 hash, MockUSDC verifyingContract, and private-key/timeout hardening.


Version `0.16.0` also adds lockfile importer validation so a committed `pnpm-lock.yaml` must include the root workspace plus apps and packages importers.


Version `0.16.0` also updates Hono package pins and adds a Hono dependency floor in `scripts/audit-dependency-policy.mjs` so known vulnerable older Hono package versions cannot pass static gates.

## 0.16.0 final pre-publish hardening

Version `0.16.0` adds stable pre-hash validation for canonical payment requirement hashes and facilitator requirement validation. This reduces accidental TypeError-style failures and keeps malformed server challenges out of signing/settlement paths.


## 0.16.0 documentation publication pass

Version `0.16.0` improves the public GitHub handoff: README now has a reviewer-friendly status and quickstart layout, docs include publishing and troubleshooting guides, sources use explicit external links, and `scripts/audit-readme.mjs` keeps README/docs UX markers checkable in static and final gates.
