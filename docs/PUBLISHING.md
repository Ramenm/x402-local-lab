# Publishing guide

Version: `0.16.0`

This guide is the last-mile path for turning the zip package into a public GitHub repository.

## Scope

This project should be published as a **local educational x402-style payments lab**. This is not production x402 infrastructure, not a mainnet-ready facilitator, and not an official x402 SDK replacement.

## 1. Prepare a clean local checkout

```bash
unzip local-x402-agent-payments-lab-github-ready-v0.16.0.zip
cd local-x402-agent-payments-lab
```

Confirm the package is clean before installing dependencies:

```bash
node scripts/doctor.mjs
node scripts/check-no-secrets.mjs
node scripts/audit-package-contents.mjs --strict-package
```

## 2. Install runtime tools

Required for full local proof:

```txt
Node >= 20
pnpm 10.33.2 via Corepack
Foundry / Forge / Anvil
```

Commands:

```bash
corepack enable
corepack prepare pnpm@10.33.2 --activate
pnpm install

curl -L https://foundry.paradigm.xyz | bash
foundryup
```

Commit the generated `pnpm-lock.yaml`. It is a release blocker by design.

## 3. Run the proof gates

Run the full gate:

```bash
pnpm final:local
```

Then run strict package/readiness checks:

```bash
pnpm package:audit:strict
pnpm lockfile:check:strict
pnpm git:readiness
```

At this point `pnpm git:readiness` may still warn that `.git` and a release tag are missing. That is expected before the first commit.

## 4. Create Git history

```bash
pnpm simulate:clean
git init -b main
git add -A
git status --short
git commit -m "Initial local x402 payments lab"
git tag v0.16.0
```

After creating the tag, run:

```bash
pnpm release:readiness
```

## 5. Push to GitHub

```bash
git remote add origin <your-repository-url>
git push -u origin main
git push origin v0.16.0
```

After the first push, confirm GitHub Actions are green.

## 6. Recommended repository settings

```txt
- Enable Dependabot alerts.
- Keep CodeQL enabled.
- Keep Dependency Review enabled for pull requests.
- Keep OpenSSF Scorecard workflow enabled for public security posture checks.
- Add branch protection for main after the first green CI run.
- Require CI checks before merging pull requests.
```

## 7. Do not publish these claims

```txt
production-ready
mainnet-ready
official x402 SDK replacement
completed Base Sepolia smoke test
completed mainnet payment
```

Use this public description instead:

```txt
Local educational x402-style payments lab demonstrating HTTP 402 challenge/retry,
EIP-712 signed payloads, method+URL resource binding, replay protection,
and local Anvil MockUSDC settlement.
```

## 8. Optional stronger supply-chain step

GitHub recommends pinning third-party Actions to full-length commit SHAs for the strongest immutability. Do this only after verifying each SHA belongs to the official action repository, not a fork. Until then, this package blocks obviously unsafe refs such as `main`, `master`, and `latest`, and uses least-privilege workflow permissions.
