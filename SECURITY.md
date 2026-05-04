# Security policy

This repository is an educational local lab. It is not production payment infrastructure.

## Hard rules

```txt
Never commit .env files
Never commit real private keys
Never use your main wallet for tests
Never use the local facilitator for mainnet money
Never trust a tx hash without receipt status
Never unlock paid content before settlement succeeds
```

## Critical nodes

| Node | Risk | Required control |
|---|---|---|
| Private keys | Full fund loss | `.env.*` ignored, fresh wallets only, no secrets in logs |
| PAYMENT-SIGNATURE | Forgery/tampering | EIP-712 signature recovery and strict field matching |
| Nonce | Replay | local nonce cache + MockUSDC authorizationState |
| Amount | Underpayment/overpayment mismatch | exact atomic-unit comparison |
| Recipient | Funds go to wrong wallet | strict `payTo` match |
| Asset | Wrong token | strict `asset` match |
| Network | Signing on wrong chain | CAIP-2 `eip155:<chainId>` + EIP-712 chainId match |
| Resource | Signature used for wrong route/service | local binding signature includes method+URL `resource`, `resourceHash`, and `paymentRequirementHash` |
| Settlement | Fake payment | wait for tx receipt and require success |
| Mainnet switch | Real-money loss | separate docs, separate env, production/CDP facilitator only |

## Repository automation

The public GitHub repository should keep these automation guards enabled:

```txt
CodeQL JavaScript/TypeScript analysis with security-extended queries
Dependabot updates for npm workspace dependencies and GitHub Actions
Dependency Review workflow for pull-request dependency risk checks
OpenSSF Scorecard workflow for public repository supply-chain posture checks
CI token scoped to least-privilege `permissions: contents: read` unless a job needs more
Checkout steps should use `persist-credentials: false`
```

## Reporting

For a personal learning repo, open an issue with:

```txt
impact
steps to reproduce
expected behavior
actual behavior
suggested fix
```

Do not paste private keys, API secrets, seed phrases, or real wallet screenshots containing sensitive information.
