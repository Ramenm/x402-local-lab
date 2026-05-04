# local-x402-agent-payments-lab

Version: `0.16.0`

A **local-first**, no-real-money Web3 payments lab for learning and showcasing an x402-style HTTP payment flow.

```txt
GET /premium -> 402 Payment Required
server returns PAYMENT-REQUIRED
agent signs payment payload
agent retries with PAYMENT-SIGNATURE
facilitator verifies + settles
server returns 200 + PAYMENT-RESPONSE
```

This repository is intentionally **not production x402 infrastructure** and is not an official SDK replacement. It is a runnable showcase repo for HTTP 402 payment challenge/retry, EIP-712 payloads, replay protection, a local facilitator service, and local Anvil MockUSDC settlement.

## Status at a glance

| Question | Answer |
|---|---|
| What is this? | Local educational x402-style payments lab. |
| What does it prove? | A complete local `402 -> sign -> retry -> verify -> settle -> 200` flow. |
| Does it use real money? | No. The default flow uses MockUSDC on local Anvil. |
| Is it production-ready? | No. It is not production x402 infrastructure and not mainnet-ready. |
| What is the strongest local proof? | `pnpm final:local` on Node 20+ with pnpm, Forge, and Anvil. |
| What blocks the first public release? | Generate and commit `pnpm-lock.yaml`, then run the release gate. |

## What it should do

```txt
1. Protect GET /premium behind a payment requirement.
2. Return PAYMENT-REQUIRED when no payment is provided.
3. Let a CLI agent parse the requirement and validate it against a signing policy.
4. Sign local API binding and ERC-3009-shaped MockUSDC settlement payloads.
5. Retry with PAYMENT-SIGNATURE.
6. Verify signatures, chain, asset, recipient, amount, method+URL resource, resource hash, payment requirement hash, expiry, and nonce.
7. In full local mode, settle MockUSDC.transferWithAuthorization on Anvil.
8. Return 200 + PAYMENT-RESPONSE only after settlement succeeds.
9. Clean generated simulation artifacts when requested.
```

## Repository shape

```txt
apps/api                 Hono API with /free and /premium
apps/agent               CLI demos for header flow and Anvil flow
apps/facilitator         Optional HTTP facilitator service with /verify and /settle
packages/shared          headers, types, base64, resource binding, EIP-712 helpers
packages/facilitator     memory facilitator and local Anvil MockUSDC facilitator
contracts                ERC-3009-shaped MockUSDC and Solidity negative tests
scripts                  checks, simulation, cleanup, evidence publishing
docs                     quickstart, publishing, troubleshooting, smoke-test templates
evals                    regression scenario JSONL files
run-history              ignored local runtime JSON storage
```

## Start here

### 1. Install toolchain

```bash
# optional: use Node 20 via nvm/asdf/mise using .nvmrc/.node-version
corepack enable
corepack prepare pnpm@10.33.2 --activate
pnpm install
```

For the first public GitHub commit, commit the generated `pnpm-lock.yaml`. CI and `pnpm release:readiness` intentionally require the lockfile so dependency drift cannot pass unnoticed; the lockfile checker also validates that all workspace importers are present. Package manifests use exact dependency specifiers plus `workspace:*`; `pnpm dependency:policy:audit` enforces this local policy, the Hono dependency floor used for this showcase, the `pnpm@10.33.2` package-manager pin, and pnpm 10 supply-chain settings in `pnpm-workspace.yaml` (`minimumReleaseAge`, `blockExoticSubdeps`, `engineStrict`, and trusted `allowBuilds`).

For the Anvil/onchain phase, install Foundry:

```bash
curl -L https://foundry.paradigm.xyz | bash
foundryup
```

### 2. Run the lightweight header demo

```bash
pnpm simulate:headers
```

Expected behavior:

```txt
GET /premium without payment -> 402
PAYMENT-REQUIRED parsed
PAYMENT-SIGNATURE sent
GET /premium with payment -> 200
PAYMENT-RESPONSE returned
```

### 3. Run the full local proof

```bash
pnpm final:local
```

`pnpm final:local` runs static checks, docs checks, TypeScript checks, JS tests, Solidity tests, the header demo, the full Anvil MockUSDC simulation, run-history audit, and cleanup. Passing it means the local demo works and the repository returns to a clean generated-artifact state.

## Optional facilitator service

```bash
pnpm facilitator:dev
```

The local facilitator service exposes:

```txt
GET  /health
GET  /supported
POST /verify
POST /settle
```

This mirrors the real x402 separation between a resource server and a facilitator, while still using local educational verification and settlement. The local facilitator rejects unsupported content types, malformed UTF-8, malformed JSON, malformed `Content-Length`, `Transfer-Encoding`, unexpected request-body fields, and oversized JSON bodies before handing data to the verifier.

## Full local simulation commands

Run once and keep local run history:

```bash
pnpm simulate:local
```

Run and clean generated artifacts:

```bash
pnpm simulate:local:clean
```

Manual cleanup:

```bash
pnpm simulate:clean:dry-run
pnpm simulate:clean
pnpm clean:audit
```

Generated artifacts intentionally excluded from the project:

```txt
run-history/*/*.json
reports/runtime-evidence/
docs/LOCAL_ANVIL_DEMO_LOG.md
.simulations/
contracts/out/
contracts/cache/
contracts/broadcast/
coverage/
dist/
*.log
```

## Optional evidence publishing

By default, runtime evidence is not committed. If you want a sanitized evidence file after `pnpm simulate:local`:

```bash
pnpm evidence:publish
pnpm evidence:audit
```

Output:

```txt
reports/runtime-evidence/LOCAL_ANVIL_DEMO_LOG.md
```

That directory is ignored by Git. Commit or copy it only intentionally.

## Checks

Useful individual checks:

```bash
pnpm doctor
pnpm secrets:check
pnpm english:audit
pnpm readme:audit
pnpm validate:static
pnpm verify:protocol
pnpm typecheck
pnpm test
pnpm contracts:test
pnpm package:audit:strict
pnpm lockfile:check
pnpm git:readiness
```

Strongest local proof:

```bash
pnpm final:local
pnpm release:readiness
```

`pnpm release:readiness` is stricter than `pnpm final:local`: it requires a committed-quality lockfile, dependency policy, full local proof, strict package audit, real Git history, an origin, and a matching release tag.

## Docker/devcontainer

```bash
docker compose build
docker compose run --rm lab
```

The Docker image installs Node 20, pnpm, Foundry, and the project dependencies so reviewers can run the full local gate from a repeatable environment. The Dockerfile intentionally uses `pnpm install --frozen-lockfile`; generate and commit `pnpm-lock.yaml` with `pnpm install` before building the image.

## Release automation

The GitHub-ready package includes least-privilege CI permissions, frozen pnpm installs, workflow timeouts/concurrency, checkout `persist-credentials: false`, CodeQL JavaScript/TypeScript security-extended scanning, Dependency Review PR checks for vulnerable dependency additions, OpenSSF Scorecard SARIF publishing, Dependabot metadata for npm and GitHub Actions, and a release audit for unsafe workflow patterns.

Local automation audit:

```bash
pnpm release:automation:audit
```

## Credentials rule

Never put real credentials in this repo. Use local ignored files:

```txt
.env.local
.env.testnet.local
.env.mainnet.local
```

`.env.example`, `.env.testnet.example`, and `.env.mainnet.example` are templates only.

## Publish to GitHub

After unpacking, installing dependencies, generating `pnpm-lock.yaml`, and passing `pnpm final:local`:

```bash
git init -b main
git add -A
git commit -m "Initial local x402 payments lab"
git tag v0.16.0
pnpm release:readiness
```

Use `pnpm simulate:clean` before committing so generated simulation files do not enter history. See [docs/PUBLISHING.md](docs/PUBLISHING.md) for the complete first-public-repo path.

## Troubleshooting

Start with [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) when one of these fails:

```txt
pnpm install
pnpm lockfile:check:strict
pnpm final:local
pnpm package:audit:strict
pnpm git:readiness:strict
```

## Correct public claim

```txt
Local educational x402-style payments lab with HTTP 402 challenge/retry,
EIP-712 signed payloads, method+URL resource binding, ERC-3009-shaped
local Anvil MockUSDC settlement, negative tests, optional facilitator HTTP service,
and clean simulation lifecycle.
```

Do not claim production readiness, mainnet-ready facilitator behavior, completed Base Sepolia testing, or completed real-money payments unless you run and document those steps separately.

## Docs

Start with [docs/README.md](docs/README.md). For a first review, read:

1. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
2. [docs/FUNCTIONALITY_MATRIX.md](docs/FUNCTIONALITY_MATRIX.md)
3. [docs/PUBLISHING.md](docs/PUBLISHING.md)
4. [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md)
5. [docs/VALIDATION_REPORT.md](docs/VALIDATION_REPORT.md)
