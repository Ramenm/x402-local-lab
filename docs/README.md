# Documentation map

This repository keeps documentation intentionally small. It is a runnable lab first, not a documentation pack.

## First review path

Read these in order when deciding whether the project is ready to publish:

1. [ARCHITECTURE.md](ARCHITECTURE.md) — components and data flow.
2. [FUNCTIONALITY_MATRIX.md](FUNCTIONALITY_MATRIX.md) — what is implemented, confirmed, and not confirmed.
3. [VALIDATION_REPORT.md](VALIDATION_REPORT.md) — checks performed for this package.
4. [PUBLISHING.md](PUBLISHING.md) — first public GitHub release path.
5. [TROUBLESHOOTING.md](TROUBLESHOOTING.md) — common local setup and release-gate failures.

## Essential files

- [ARCHITECTURE.md](ARCHITECTURE.md) — components and data flow.
- [CRITICAL_NODES.md](CRITICAL_NODES.md) — sensitive functionality and failure modes.
- [RUNTIME_AND_CLEANUP.md](RUNTIME_AND_CLEANUP.md) — simulate, publish optional evidence, clean generated artifacts.
- [FUNCTIONALITY_MATRIX.md](FUNCTIONALITY_MATRIX.md) — what is implemented, confirmed, and not confirmed.
- [VALIDATION_REPORT.md](VALIDATION_REPORT.md) — checks performed for this package.
- [SOURCES.md](SOURCES.md) — external references used while designing the lab.
- [GITHUB_RELEASE_CHECKLIST.md](GITHUB_RELEASE_CHECKLIST.md) — last checklist before publishing to GitHub.
- [PUBLISHING.md](PUBLISHING.md) — step-by-step public repository handoff.
- [TROUBLESHOOTING.md](TROUBLESHOOTING.md) — fixes for common setup, lockfile, Foundry, cleanup, and release-gate failures.

## Optional evidence templates

- [LOCAL_ANVIL_DEMO_LOG.template.md](LOCAL_ANVIL_DEMO_LOG.template.md)
- [BASE_SEPOLIA_SMOKE_TEST.template.md](BASE_SEPOLIA_SMOKE_TEST.template.md)
- [REAL_MONEY_SMOKE_TEST.template.md](REAL_MONEY_SMOKE_TEST.template.md)

Generated evidence and run history are not committed by default. Use `pnpm simulate:clean` to remove local generated artifacts.
