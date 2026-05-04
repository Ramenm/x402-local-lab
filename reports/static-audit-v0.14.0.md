# Static audit v0.14.0

This pass checked the packaged project for the last practical pre-publication gaps that could be closed inside the sandbox.

## Fixed in this pass

- Moved the pinned project package manager from `pnpm@9.15.0` to `pnpm@10.33.2` so the release flow can use pnpm 10 supply-chain controls while staying compatible with the Node 20 toolchain used by this showcase.
- Added pnpm 10 guardrails in `pnpm-workspace.yaml`: `minimumReleaseAge: 1440`, `blockExoticSubdeps: true`, `engineStrict: true`, and an explicit trusted `allowBuilds` entry for `esbuild`.
- Hardened `buildPathResource`, `buildHttpResource`, and `canonicalResource` to reject surrounding/raw whitespace instead of silently trimming or URL-encoding resource methods or targets before hashing/signing.
- Added tests and static audit markers for the resource-whitespace guard and pnpm supply-chain policy.
- Updated Docker, CI, preflight, release checklist, lockfile checker, and docs to use `pnpm@10.33.2`.

## Sandbox scope

Static audits and dependency-free TypeScript sanity checks can run in this sandbox. Full runtime proof still requires Node 20+, pnpm, Forge, Anvil, a generated `pnpm-lock.yaml`, and `pnpm final:local` on the developer machine.
