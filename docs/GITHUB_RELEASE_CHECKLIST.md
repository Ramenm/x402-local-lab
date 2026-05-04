# GitHub release checklist

Version: `0.16.0`

Use this before creating the first public commit or release tag.

## Required local checks

```bash
corepack enable
corepack prepare pnpm@10.33.2 --activate
pnpm install
pnpm final:local
pnpm simulate:clean
pnpm package:audit:strict
pnpm lockfile:check:strict
pnpm git:readiness
```

## Public repository checklist

```txt
[ ] pnpm final:local passed on Node 20+ with Foundry installed
[ ] pnpm-lock.yaml is committed after `pnpm install`
[ ] `pnpm lockfile:check:strict` passes
[ ] `pnpm readme:audit` passes
[ ] no .env, .npmrc, node_modules, run-history JSON, logs, or build outputs are staged
[ ] README public claim says local educational lab, not production infrastructure
[ ] optional evidence under reports/runtime-evidence was either removed or intentionally reviewed
[ ] first commit made from a clean generated-artifact state
[ ] release tag matches package.json version
[ ] GitHub Actions are green after first push
```

## Recommended first commit

```bash
git init -b main
git add -A
git status --short
git commit -m "Initial local x402 payments lab"
git tag v0.16.0
pnpm release:readiness
```

## Release automation checklist

```txt
[ ] GitHub Actions CI uses least-privilege `permissions: contents: read`
[ ] GitHub Actions workflows include `timeout-minutes` and `concurrency` guards
[ ] CI uses `pnpm install --frozen-lockfile` and committed pnpm-lock.yaml
[ ] CodeQL workflow is enabled for JavaScript/TypeScript with security-extended queries
[ ] OpenSSF Scorecard workflow is enabled and uploads SARIF results
[ ] Dependency Review workflow is enabled for pull requests and fails on vulnerable moderate+ dependency additions
[ ] Checkout steps use `persist-credentials: false`
[ ] Dependabot is enabled for npm workspace dependencies and GitHub Actions
[ ] Optional stronger supply-chain step: pin third-party GitHub Actions to reviewed full-length SHAs after the first public run
[ ] `pnpm release:automation:audit` passes
```

## Documentation checklist

```txt
[ ] README explains what the project is, what it is not, and how to run it
[ ] docs/README.md lists every docs markdown file
[ ] docs/PUBLISHING.md matches the current version tag and release flow
[ ] docs/TROUBLESHOOTING.md covers the common lockfile/toolchain/cleanup failures
[ ] docs/SOURCES.md links to external protocol, security, and repository references
[ ] docs/VALIDATION_REPORT.md separates sandbox checks from runtime checks
```

## Do not publish these claims

```txt
production-ready
mainnet-ready
official x402 SDK replacement
completed Base Sepolia smoke test
completed mainnet payment
```
