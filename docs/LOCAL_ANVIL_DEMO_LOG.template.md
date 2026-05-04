# Local Anvil demo log template

Generated runtime evidence is not committed by default.

To create a sanitized evidence file after a full local simulation:

```bash
pnpm simulate:local
pnpm evidence:publish
pnpm evidence:audit
```

Generated output path:

```txt
reports/runtime-evidence/LOCAL_ANVIL_DEMO_LOG.md
```

This directory is ignored by Git. Commit only if you intentionally want to share sanitized local evidence.
