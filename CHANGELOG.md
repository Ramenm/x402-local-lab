# Changelog

## 0.16.0 - Final pre-publish validation-hardening pass

- Added pre-hash validation for canonical payment requirement hashing so malformed `resourceHash`, `payTo`, `asset`, or `maxTimeoutSeconds` inputs fail with stable validation errors instead of incidental runtime errors.
- Reordered facilitator-side payment requirement validation so invalid requirement addresses/timeouts are rejected before `hashPaymentRequirement(...)` is called.
- Added regression tests for malformed canonical hash inputs and malformed facilitator requirement address fields.
- Updated bughunt/protocol audits so these validation-order guarantees cannot be silently regressed.
- Kept the `pnpm@10.33.2` supply-chain guardrails, exact dependency policy, Hono security floors, and strict lockfile-importer gate from the pre-publication pass.

## 0.16.0 - Pre-publication supply-chain and resource strictness pass

- Moved the pinned package manager from `pnpm@9.15.0` to `pnpm@10.33.2`, the current pnpm 10 line appropriate for the Node 20 toolchain used by this showcase.
- Added pnpm 10 supply-chain guardrails in `pnpm-workspace.yaml`: `minimumReleaseAge: 1440`, `blockExoticSubdeps: true`, `engineStrict: true`, and an explicit `allowBuilds` entry for trusted `esbuild` install-time builds.
- Hardened `buildPathResource`, `buildHttpResource`, and `canonicalResource` so resource methods and targets reject surrounding/raw whitespace instead of silently trimming or URL-encoding before hashing/signing.
- Added regression tests and static audit markers for the new resource-whitespace rejection and pnpm supply-chain policy.
- Updated Docker, CI, release checklist, lockfile checker, and preflight messaging to use `pnpm@10.33.2`.

## 0.13.0 - Final implementation/audit alignment pass

- Implemented resource hardening that was previously documented but not fully enforced: rejected percent-encoded control characters, `TRACE`, and `CONNECT` resource methods before hashing/signing.
- Added runtime validation for caller-supplied `resourceHash` and `paymentRequirementHash` values before lowercase comparison so malformed optional hashes fail with explicit errors.
- Added `MockUSDC` EIP-712 domain validation so `verifyingContract` must be a valid EVM address before typed-data signing/recovery.
- Hardened onchain mock facilitator configuration by validating `settlerPrivateKey`, rejecting the zero private key, and bounding `timeoutMs`.
- Hardened demo private-key parsing by rejecting zero private keys and rejecting Anvil RPC URLs with surrounding whitespace.
- Added regression tests and static audit markers for these implementation-alignment fixes.
- Strengthened the lockfile checker so a present `pnpm-lock.yaml` must include the expected root, app, and package workspace importers.
- Updated Hono dependencies to patched/current exact versions and added dependency-policy floors for `hono` and `@hono/node-server` so known-vulnerable older versions cannot pass static gates.
- Kept the final release blocker explicit: generate and commit a real `pnpm-lock.yaml`, then run `pnpm final:local` with Node 20+, pnpm, Forge, and Anvil.

## 0.12.2 - Readiness consolidation

- Restored exact package dependency specifiers after the workflow-hardening pass so the project keeps deterministic package manifests before the lockfile is generated.
- Added `scripts/audit-dependency-policy.mjs` back into static, docs, final-local, CI, and release-readiness gates.
- Made release automation auditing check for the dependency-policy marker so this guard cannot disappear silently.
- Kept the remaining release blocker explicit: generate and commit `pnpm-lock.yaml`, then run `pnpm final:local` on Node 20+, pnpm, Forge, and Anvil.

## 0.12.1 - HTTP/request-smuggling and release-safety polish

- Hardened the standalone facilitator JSON API by rejecting `Transfer-Encoding` on local `/verify` and `/settle` requests and returning a structured `invalid Content-Length` error for malformed size headers.
- Added regression tests for `Transfer-Encoding` rejection and malformed `Content-Length` handling.
- Hardened the local Anvil demo RPC URL parser by requiring an explicit loopback TCP port and a plain origin without path, query, or fragment.
- Added workflow-level `concurrency` and `timeout-minutes` to CI, CodeQL, and OpenSSF Scorecard jobs.
- Added an OpenSSF Scorecard workflow that publishes SARIF through GitHub code scanning for public repository supply-chain checks.
- Added a Dependency Review PR workflow that fails on vulnerable moderate-or-higher dependency additions.
- Set `persist-credentials: false` on checkout steps so validation jobs do not keep write-capable Git credentials around unnecessarily.
- Expanded release automation audits to catch unsafe workflow patterns such as `pull_request_target`, `write-all`, secrets in default validation workflows, floating `main`/`latest` action refs, missing timeouts, and missing concurrency guards.

## 0.11.0 - Release-security and protocol strictness milestone

- Added CodeQL JavaScript/TypeScript security-extended scanning and Dependabot metadata for npm and GitHub Actions.
- Added a release automation audit that checks CI least-privilege permissions, frozen pnpm installs, CodeQL, and Dependabot markers.
- Hardened resource canonicalization by rejecting fragments, duplicate query parameter keys, raw whitespace in path resources, unsafe MIME types, and unexpected PaymentRequirement fields.
- Hardened facilitator verification by rejecting unexpected payment, payload, authorization, and HTTP API body fields before signature recovery.
- Hardened local facilitator metadata by validating and deduplicating supported networks and adding no-store/nosniff response headers.
- Hardened durable nonce storage with a 1 MiB persisted snapshot cap and safer external-persistence merging.
- Hardened local demo RPC handling by rejecting credentialed RPC URLs and non-loopback Anvil demo URLs.
- Added regression tests and audit markers for the release-security/protocol-strictness fixes.

## 0.6.6 - Final hardening pass

- Added facilitator HTTP content-type enforcement for `application/json` and `application/*+json` requests.
- Replaced full-body text parsing with bounded UTF-8 stream reading in the standalone facilitator app.
- Added malformed UTF-8, unsupported content-type, JSON suffix content-type, and stricter body-limit regression tests.
- Added agent-side PaymentRequirement validation before signing untrusted server challenges. Agent validates PaymentRequirement objects before signing.
- Tightened local demo env parsing for ports, chain IDs, RPC URLs, and facilitator hostnames.
- Rejected raw whitespace in path resource bindings; clients should percent-encode spaces.
- Hardened FileNonceStore with external persisted-key observation, random temp paths, and on-disk snapshot merging before writes.

## 0.6.5 - Facilitator request-body guard pass

- Added explicit declared and actual JSON-body size guards to the standalone facilitator HTTP API.
- Rejected malformed `Content-Length` values such as exponent notation instead of coercing them through `Number()`.
- Switched facilitator request parsing to bounded raw-text parsing before JSON decoding, so bodies without a declared `Content-Length` are still capped.
- Added regression tests and bughunt audit markers for the facilitator request-body limit.

## 0.6.4 - Deep bug-hunt regression pass

- Added decoded-size limits and fatal UTF-8 handling to Base64 JSON decoding so malformed or oversized payment headers fail before JSON parsing.
- Normalized malformed UTF-8 and malformed JSON errors to `invalid base64 JSON payload` for predictable caller handling.
- Made `encodeBase64Json` reject values that cannot be represented as JSON instead of relying on `Buffer.from(undefined)` behavior.
- Normalized JSON serialization failures for BigInt/circular payloads and non-string decode inputs.
- Fixed durable nonce-store failure semantics: `FileNonceStore.add` now writes the next snapshot first and mutates memory only after the durable flush succeeds.
- Structured local settlement failure when durable nonce recording fails instead of throwing through direct callers.
- Added regression tests for base64 maxBytes, malformed UTF-8/JSON, JSON-serialization failures, and durable nonce flush failures.
- Rejected protocol-relative path resources like `//evil.example/path` to avoid ambiguous path-vs-URL resource binding.
- Added pre-hash `PaymentRequirement` input validation for network, uint256 amount, addresses, resource text, MIME type, description, and timeout bounds.
- Required generated `PaymentRequirement.resource` values to be canonical `METHOD + http(s) URL/path` strings before hashing.
- Made facilitator requirement validation reject non-canonical resources even when the supplied resource and requirement hashes are internally consistent.
- Added environment parsing guards for demo ports, Anvil chain IDs, RPC URLs, local price units, and local mint units.
- Tightened secret scanning so non-local RPC URLs in private env files are treated as possible secrets even when the URL does not literally contain `key` or `token`.
- Rejected unsafe direct EIP-712 domain chain IDs and unsafe onchain facilitator chain IDs before typed-data signing/client setup.
- Computed timeout skew with exact BigInt arithmetic instead of adding to a JavaScript number first.
- Normalized supplied `resourceHash` and `paymentRequirementHash` hash casing before returning payment requirements.
- Added `bughunt:audit` to keep the new bug-fix regressions visible in static gates.

## 0.6.2 - Bug-hunt hardening pass

- Fixed strict `eip155:<chainId>` parsing so malformed networks like `foo:31337`, `eip155:31337:extra`, and `eip155:01` no longer pass runtime validation.
- Added uint256 boundary validation for payment amounts and validity timestamps before EIP-712 recovery.
- Hardened resource canonicalization by rejecting non-HTTP(S) URLs, embedded credentials, unsafe HTTP method tokens, and control characters.
- Made base64 JSON decoding canonical instead of relying on Node's permissive base64 decoder.
- Made `makeResourceBoundRequirement` throw if caller-supplied hashes do not match the canonical resource or requirement.
- Hardened durable replay storage with replay-key validation and atomic file replacement.
- Made the standalone facilitator API return structured JSON errors when injected facilitators throw.
- Made onchain facilitator verification check configured chain ID and onchain authorization state before reporting a payment as valid.
- Prevented cleanup walking into `node_modules`/`.pnpm-store` unless dependency cleanup is explicitly requested.
- Added regression tests and static audit markers for the hardening changes.

## 0.6.1 - Release reproducibility guard

- Added `lockfile:check` and `lockfile:check:strict` so a missing `pnpm-lock.yaml` is visible during local checks and blocking during release readiness.
- Made CI use `pnpm install --frozen-lockfile` instead of falling back to non-frozen dependency resolution.
- Added `release:readiness` as the final public-repo gate after a Git repository, lockfile, origin, and release tag exist.
- Updated validation wording to avoid stale sandbox toolchain claims.

## 0.6.0 - GitHub hardening and ERC-3009 alignment

- Aligned MockUSDC typed data with the ERC-3009 `TransferWithAuthorization(address from,address to,uint256 value,uint256 validAfter,uint256 validBefore,bytes32 nonce)` field shape.
- Switched MockUSDC settlement calls to the canonical `v`, `r`, `s` transferWithAuthorization interface while keeping local signatures as 65-byte hex payloads in the agent.
- Added request-origin resource binding for `/premium` so the signed local payment authorization commits to the concrete HTTP method and URL returned by the paywall challenge.
- Added static ERC-3009 shape auditing, GitHub publish checklist, Docker/devcontainer scaffolding, and clearer docs for public repository handoff.

## 0.5.0 - Cleanup safety and evidence alignment

- Fixed local Anvil run-history evidence alignment by saving `unpaidStatus` from the initial 402 request.
- Made `simulate:local:clean` cleanup failure-safe through a `finally` path.
- Added `simulate:clean:dry-run` for non-destructive cleanup preview.
- Added `cleanup:safety:audit` to verify cleanup/evidence lifecycle markers.
- Kept the package slim: no extra guide pack, only code, tests, configs, core docs, reports, evals, and reusable scripts.

## 0.4.9 - slim simulation lifecycle

- Converted the package from documentation-heavy handoff style to a slim runnable repository.
- Removed numbered guide-style documentation files and kept only essential docs, templates, and reports.
- Added `pnpm simulate:local`, `pnpm simulate:local:clean`, `pnpm simulate:clean`, and `pnpm clean:audit`.
- Added `scripts/clean-generated.mjs` to remove run history JSON, optional evidence output, Foundry build artifacts, coverage, dist folders, logs, and simulation scratch directories.
- Added `scripts/audit-clean-state.mjs` to verify that generated simulation/build/evidence artifacts are absent before packaging or committing.
- Added `scripts/audit-run-history.mjs` so a full local simulation can be verified without publishing evidence into docs.
- Moved optional sanitized evidence output to ignored `reports/runtime-evidence/` instead of committed docs.
- Updated `pnpm final:local` so it runs the full local demo and then cleans generated artifacts.
- Updated audits, package checks, Git readiness, and CI expectations for the slim package.

## 0.4.6 - Git/history handoff

- Added Git readiness and handoff notes.
- Added next-step documentation for local runtime proof, Git commit, GitHub push, and optional testnet/mainnet work.

## 0.4.5 - English-only package

- Converted localized documentation to English.
- Added English-only audit.

## 0.4.4 - JS/header runtime confirmation

- Confirmed the JS/header flow in an environment where pnpm dependencies were available.
- Kept Anvil/Forge runtime proof as local-machine work.

## Earlier versions

- Built the local x402-style lab scaffold.
- Added Hono API, CLI agent, shared payload helpers, local facilitator, Anvil MockUSDC facilitator, MockUSDC contract, tests, docs, package audits, secret scans, eval cases, and readiness checks.
