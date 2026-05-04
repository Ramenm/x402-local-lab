# Validation report

Package: `0.16.0`
Date: 2026-05-04

## Confirmed in this package pass

```txt
[x] English-only documentation
[x] Slim documentation layout
[x] Package versions aligned
[x] Hono dependencies use patched/current exact versions and dependency-policy security floors
[x] Lockfile guard added for release readiness
[x] Lockfile checker validates expected workspace importers when `pnpm-lock.yaml` is present
[x] Docker/devcontainer scaffolding added for repeatable local review
[x] Optional facilitator HTTP service added for /verify and /settle
[x] MockUSDC ERC-3009 field shape aligned to from/to/value/validAfter/validBefore/nonce
[x] Method+URL resource binding and requirement hash added
[x] Markdown local links checked
[x] Secret scanner present and covers .env/.npmrc paths
[x] Package audit present
[x] Clean simulation lifecycle scripts added
[x] Clean-state audit added
[x] Cleanup-safety audit added
[x] `simulate:local:clean` cleanup is failure-safe through a finally path
[x] Anvil run-history now records both `unpaidStatus` and `paidStatus`
[x] Eval JSONL files kept
[x] No generated simulation evidence included in the package
[x] Strict eip155 network parsing added; non-eip155 prefixes and malformed CAIP-2 strings are rejected
[x] uint256 string boundary validation added before EIP-712 conversion and signature recovery
[x] Canonical base64 JSON decoding added; malformed, noncanonical, oversized, and non-UTF-8 headers are rejected
[x] HTTP resource binding now rejects credentials, non-http(s) protocols, protocol-relative path resources, unsafe methods, and control characters
[x] File-backed nonce store now validates replay keys, writes atomically through a temporary file, and mutates memory only after durable flush succeeds
[x] Standalone facilitator API now returns structured JSON errors for injected verifier/settler failures
[x] Dockerfile dependency install is lockfile-strict with `pnpm install --frozen-lockfile`
[x] Secret scanner fail-test passed with temporary `.env.mainnet.local`
[x] Cleanup fail-test passed with temporary generated artifacts
[x] Evidence writer/auditor smoke-test passed with synthetic safe run-history
[x] Base64 JSON helpers reject non-string decode inputs and normalize non-serializable encode failures
[x] Direct EIP-712 domain builders and onchain facilitator constructors reject unsafe chain IDs
[x] Local settlement returns a structured failure when durable nonce recording fails
[x] Timeout-window skew uses exact BigInt arithmetic after maxTimeoutSeconds validation
[x] PaymentRequirement construction now validates network, amount, addresses, resource, MIME type, description, and timeout before hashing
[x] Demo env parsing now rejects invalid ports, chain IDs, RPC URL protocols, price units, and mint/price mismatches
[x] Secret scanner fail-test also covers non-local RPC URLs without literal key/token words
[x] Standalone facilitator API rejects malformed Content-Length values and caps both declared and actual JSON body size
[x] Standalone facilitator API enforces JSON content types and rejects malformed UTF-8 request bodies
[x] Agent-side validation: agent validates PaymentRequirement objects before signing untrusted server challenges
[x] Path resource bindings reject raw whitespace; clients should percent-encode spaces
[x] File-backed nonce store observes externally persisted keys, merges the latest on-disk snapshot before flush, and uses random temporary file names
[x] Resource binding now rejects fragments, duplicate query parameter keys, unsafe MIME types, and unexpected field values in PaymentRequirement objects
[x] Facilitator verification rejects unexpected payment, payload, authorization, and HTTP API request-body fields before signature recovery
[x] Standalone facilitator metadata validates and deduplicates supported networks and sets no-store/nosniff headers
[x] File-backed nonce store rejects oversized persisted snapshots before JSON parsing
[x] Local demo RPC URLs reject credentials and require loopback Anvil RPC URLs where applicable
[x] Release automation added: CodeQL JavaScript/TypeScript security-extended scan, Dependency Review PR workflow, OpenSSF Scorecard SARIF workflow, Dependabot metadata, checkout `persist-credentials: false`, and least-privilege CI permissions
[x] Standalone facilitator API rejects `Transfer-Encoding` and malformed `Content-Length` before reading JSON bodies
[x] Local Anvil demo RPC URLs now require an explicit loopback TCP port and a plain origin without path, query, or fragment
[x] CI and CodeQL workflows now include job timeouts, workflow concurrency, and release-audit checks for unsafe workflow patterns
[x] Resource binding rejects percent-encoded control characters before hashing or signing
[x] Resource binding rejects `TRACE` and `CONNECT` methods
[x] Optional `resourceHash` and `paymentRequirementHash` inputs are validated as bytes32 before comparison
[x] MockUSDC EIP-712 domain builder validates `verifyingContract` as an EVM address
[x] Onchain mock facilitator rejects malformed, zero, or unsafe settler private keys and invalid timeout values
[x] Demo private-key parsing rejects the zero private key
[x] Project package manager pin moved to `pnpm@10.33.2` for pnpm 10 supply-chain controls
[x] `pnpm-workspace.yaml` records `minimumReleaseAge: 1440`, `blockExoticSubdeps: true`, `engineStrict: true`, and an explicit `allowBuilds` entry for `esbuild`
[x] Resource helper functions reject surrounding/raw whitespace instead of silently trimming or URL-encoding before hashing/signing

[x] README reorganized into a GitHub-first onboarding page with status, quickstart, checks, publishing, and troubleshooting paths
[x] docs/PUBLISHING.md added for first-public-repository handoff
[x] docs/TROUBLESHOOTING.md added for common local setup, lockfile, Foundry, cleanup, and release-gate failures
[x] docs/SOURCES.md now uses explicit external links for protocol, tooling, repository, and security references
[x] README/documentation UX audit added through `pnpm readme:audit`
```

## Runtime checks still requiring a local machine

```txt
[ ] pnpm install
[ ] pnpm typecheck
[ ] pnpm test
[ ] forge build
[ ] forge test
[ ] pnpm contracts:test
[ ] pnpm simulate:headers
[ ] pnpm simulate:local
[ ] pnpm simulate:local:clean
[ ] pnpm final:local
```

Why: the final onchain proof requires Node 20+, pnpm dependencies, Forge, and Anvil.

## Correct status wording

```txt
Ready as a slim local-first showcase package.
Full local runtime proof is confirmed only after pnpm final:local passes on the developer machine.
Not production-ready.
Not mainnet-ready.
Not an official x402 SDK replacement.
```

## Sandbox static audit on 2026-05-03

The following commands passed in the package sandbox:

```txt
node scripts/doctor.mjs
node scripts/check-lockfile.mjs
node scripts/check-no-secrets.mjs
node scripts/check-versions.mjs
node scripts/check-doc-links.mjs
node scripts/audit-docs.mjs
node scripts/audit-readme.mjs
node scripts/audit-protocol-hardening.mjs
node scripts/audit-sensitive-functionality.mjs
node scripts/audit-bughunt-regressions.mjs
node scripts/audit-evals.mjs
node scripts/audit-package-contents.mjs
node scripts/audit-clean-state.mjs
node scripts/audit-cleanup-safety.mjs
node scripts/audit-final-readiness.mjs
node scripts/check-english-only.mjs
node scripts/showcase-check.mjs
```

Runtime proof was not executed in the sandbox because pnpm could not be activated through Corepack and Forge/Anvil were not available. Node >=20 was not present in this sandbox, Corepack could not download pnpm from the npm registry, and Foundry/Anvil were not available. Run `pnpm final:local` on a Node 20+ machine with pnpm and Foundry installed before publishing a release claim.

## 0.16.0 validation-order update

Version `0.16.0` adds pre-hash requirement validation for canonical payment requirement hashing and facilitator verification. Malformed requirement hashes, addresses, and timeout fields now fail with stable validation errors before hashing or signature recovery paths are reached.

## 0.16.0 documentation polish update

Version `0.16.0` focuses on repository presentation and first-run clarity. README now has a public GitHub onboarding structure, docs include a publishing guide and troubleshooting guide, external sources are linked directly, and `scripts/audit-readme.mjs` keeps the README/docs handoff markers checkable.
