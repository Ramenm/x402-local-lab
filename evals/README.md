# Evals

These JSONL files describe production-like payment-agent scenarios for future automated regression tests.

- `payment-flow-cases.jsonl` — visible regression cases.
- `payment-flow-heldout.jsonl` — held-out cases that should not be used when writing the first implementation.

Run:

```bash
pnpm evals:audit
```

The audit validates schema, categories, unique ids, expected statuses and that the held-out set stays separate.
