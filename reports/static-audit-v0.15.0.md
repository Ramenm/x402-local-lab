# Static audit v0.15.0

Scope: final pre-publish sandbox pass.

Confirmed by static/audit scripts:

- `pnpm@10.33.2` package-manager pin and pnpm workspace supply-chain guardrails are present.
- Direct dependencies are exact-pinned or `workspace:*`; Hono package floors are enforced.
- Resource binding rejects protocol-relative targets, fragments, duplicate query keys, raw/surrounding whitespace, forbidden methods, and percent-encoded control characters.
- Canonical payment requirement hashing validates bytes32/address/timeout fields before normalization.
- Facilitator requirement verification rejects malformed requirement fields before hashing and before payment/signature validation.
- CI/security workflows include CodeQL, Dependency Review, Dependabot, OpenSSF Scorecard, least-privilege permissions, workflow timeouts, concurrency, and checkout credential persistence disabled.

Runtime status: `pnpm-lock.yaml`, `pnpm final:local`, Foundry/Anvil tests, and git tag creation remain developer-machine gates.
