# Troubleshooting

Version: `0.16.0`

Use this when local proof gates fail.

## `preflight` says Node is too old

Expected local toolchain:

```txt
Node >= 20
pnpm 10.33.2
Forge / Anvil
```

Fix with your preferred version manager, then retry:

```bash
node --version
pnpm --version
forge --version
anvil --version
pnpm final:local
```

## Corepack cannot activate pnpm

Try:

```bash
corepack enable
corepack prepare pnpm@10.33.2 --activate
pnpm --version
```

If your network blocks package downloads, install pnpm through your normal local package manager and keep the package-manager version aligned with `package.json`.

## `pnpm-lock.yaml is missing`

This is expected immediately after unpacking the zip.

Fix:

```bash
corepack enable
corepack prepare pnpm@10.33.2 --activate
pnpm install
pnpm lockfile:check:strict
```

Then commit `pnpm-lock.yaml`.

## `pnpm install --frozen-lockfile` fails

The lockfile is stale or incomplete.

Fix:

```bash
pnpm install
pnpm lockfile:check:strict
git diff -- pnpm-lock.yaml
```

Review the diff before committing it.

## Foundry or Anvil is missing

Install Foundry:

```bash
curl -L https://foundry.paradigm.xyz | bash
foundryup
```

Then check:

```bash
forge --version
anvil --version
pnpm contracts:test
```

## Anvil port is already in use

Stop the process using the default port or set an explicit local port if the demo supports it through env configuration. Keep local Anvil RPC URLs loopback-only, with an explicit TCP port and no credentials, path, query, or fragment.

## Secret scan fails

Do not commit private credentials. Move real values into ignored local files:

```txt
.env.local
.env.testnet.local
.env.mainnet.local
```

Keep only template placeholders in:

```txt
.env.example
.env.testnet.example
.env.mainnet.example
```

## Package audit fails

The package audit blocks generated/private artifacts. Remove them with:

```bash
pnpm simulate:clean
pnpm clean:audit
pnpm package:audit:strict
```

Do not package:

```txt
node_modules
.pnpm-store
contracts/out
contracts/cache
contracts/broadcast
reports/runtime-evidence
run-history/*/*.json
.env.local
*.log
```

## Dependency policy audit fails

The project expects exact dependency versions and `workspace:*` internal dependencies.

Fix package manifests so dependency specifiers are not floating ranges such as:

```txt
^1.2.3
~1.2.3
latest
```

Then run:

```bash
pnpm dependency:policy:audit
```

## git:readiness:strict fails

Before release, it expects:

```txt
real .git directory
origin remote
matching v0.16.0 tag
pnpm-lock.yaml
clean generated-artifact state
```

Fix:

```bash
git init -b main
git remote add origin <your-repository-url>
git add -A
git commit -m "Initial local x402 payments lab"
git tag v0.16.0
pnpm git:readiness:strict
```

## `PAYMENT-REQUIRED` or `PAYMENT-SIGNATURE` flow fails

Run the lighter flow first:

```bash
pnpm simulate:headers
```

Then run the full flow:

```bash
pnpm simulate:local
```

If the full flow fails, inspect sanitized run history locally, then clean:

```bash
pnpm run-history:audit
pnpm simulate:clean
```

## Docker build fails before install

The Dockerfile uses `pnpm install --frozen-lockfile`. Generate and commit `pnpm-lock.yaml` before building:

```bash
pnpm install
docker compose build
```
