# Contributing

## Development rules

1. Write or update tests when changing payment behavior.
2. Any payment-flow change must update `docs/CRITICAL_NODES.md` and `docs/FUNCTIONALITY_MATRIX.md`.
3. Any runtime artifact behavior change must update `docs/RUNTIME_AND_CLEANUP.md`.
4. Do not add generated evidence, run JSON, build output, caches, logs, `.env` files, or `.npmrc` credentials to commits.
5. Do not expand scope into NFT marketplace, token launch, or unrelated frontend work until `pnpm final:local` passes.

## Local checks

```bash
pnpm validate:static
pnpm docs:audit
pnpm english:audit
pnpm typecheck
pnpm test
pnpm contracts:test
pnpm simulate:local:clean
```

Before committing generated work, run:

```bash
pnpm simulate:clean
pnpm clean:audit
```
