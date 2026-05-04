# Functionality matrix

Version: `0.16.0`

| Area | Status | Evidence path |
|---|---|---|
| HTTP 402 challenge | Implemented | `apps/api/src/app.ts`, `apps/agent/src/demo.ts` |
| PAYMENT-REQUIRED / PAYMENT-SIGNATURE / PAYMENT-RESPONSE headers | Implemented | `packages/shared/src/headers.ts` |
| Local EIP-712 payment binding | Implemented | `packages/shared`, `apps/agent/src/buildPayment.ts` |
| Method+URL resource binding and requirement hash | Implemented | `packages/shared/src/resourceBinding.ts`, `packages/facilitator/src/verifyPayment.ts` |
| Optional facilitator HTTP service | Implemented | `apps/facilitator/src/app.ts` |
| Memory facilitator | Implemented | `packages/facilitator/src/localFacilitator.ts` |
| Replay and malformed payload guards | Implemented | `packages/facilitator/src/verifyPayment.ts`, JS tests |
| Anvil MockUSDC settlement | Implemented, requires local Foundry runtime | `packages/facilitator/src/onchainMockUsdcFacilitator.ts`, `contracts/src/MockUSDC.sol` |
| ERC-3009-shaped MockUSDC settlement details | Implemented, local-only | `contracts/src/MockUSDC.sol`, `packages/shared/src/mockUsdcEip3009.ts` |
| Solidity negative tests | Present, requires Forge runtime | `contracts/test/MockUSDC.t.sol` |
| Clean simulation lifecycle | Implemented | `scripts/simulate-local-cycle.mjs`, `scripts/clean-generated.mjs`, `scripts/audit-clean-state.mjs` |
| Base Sepolia smoke test | Template only | `docs/BASE_SEPOLIA_SMOKE_TEST.template.md` |
| Mainnet micro-payment | Template only; not performed | `docs/REAL_MONEY_SMOKE_TEST.template.md` |
| Production x402 SDK | Not claimed | This repository is not production x402 infrastructure |

## Confirmation levels

```txt
Static/package/docs/security checks: can be run in limited environments.
Header-only JS flow: can be run after pnpm install.
Full Anvil proof: requires Node 20+, pnpm, Forge, and Anvil.
Testnet/mainnet proof: separate external credential-dependent work.
```
