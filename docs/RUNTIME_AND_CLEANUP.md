# Runtime and cleanup

The repository is designed so simulations can run without leaving permanent project clutter.

## Header-only simulation

```bash
pnpm simulate:headers
```

Expected behavior:

```txt
GET /premium -> 402
PAYMENT-REQUIRED parsed
PAYMENT-SIGNATURE sent
GET /premium -> 200
```

This mode does not require Foundry or Anvil.

## Full local Anvil simulation

```bash
pnpm simulate:local
```

Expected behavior:

```txt
forge build
anvil starts locally
MockUSDC deployed
buyer funded with mock USDC
GET /premium -> 402
MockUSDC.transferWithAuthorization settled
seller delta == expected amount
GET /premium -> 200
run-history/local-anvil/*.json created
```

## Ephemeral simulation: run and clean

```bash
pnpm simulate:local:clean
```

This runs the full local simulation, audits the latest run history, deletes generated artifacts, and checks that the repository returned to a clean generated-artifact state. Cleanup runs in a `finally` path, so generated artifacts are also cleaned when the simulation fails midway. This is the clean-state audit path.

## Clean generated artifacts manually

```bash
pnpm simulate:clean:dry-run
pnpm simulate:clean
pnpm clean:audit
```

Removed paths include:

```txt
run-history/*/*.json
docs/LOCAL_ANVIL_DEMO_LOG.md
reports/runtime-evidence/
.simulations/
contracts/out/
contracts/cache/
contracts/broadcast/
coverage/
dist/
*.log
```

The cleaner does not remove `.git`, source files, `.env.example` files, or real `.env.local` files. Private env files are ignored and caught by package audits, but deletion of real credentials is left to the user.

## Optional evidence publishing

If you want a sanitized evidence file after `pnpm simulate:local`, run:

```bash
pnpm evidence:publish
pnpm evidence:audit
```

This writes `reports/runtime-evidence/LOCAL_ANVIL_DEMO_LOG.md`. That directory is ignored by Git and excluded from release packages by the package audit.

## Strongest local proof

```bash
pnpm final:local
```

In this slim package, `final:local` runs static checks, tests, contract tests, the header demo, the full local Anvil simulation, and cleanup. A successful run proves the demo works and leaves no generated simulation artifacts behind.

## Cleanup safety contract

`pnpm cleanup:safety:audit` checks that the local simulation script still cleans generated artifacts through a failure-safe `finally` path, and that Anvil run-history fields line up with evidence publishing.
