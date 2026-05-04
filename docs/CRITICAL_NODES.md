# Critical nodes

These paths are sensitive because mistakes can create false payment acceptance, replay, leaked credentials, or misleading showcase claims.

| Node | Risk | Guard in this repo |
|---|---|---|
| Private keys and credentials | Real funds or API keys can leak | `.env*` ignored, secret scanner, package audit, `.npmrc` checks |
| `PAYMENT-REQUIRED` | Client may pay wrong resource or token | typed requirement, method+URL resource binding, resource hash, payment requirement hash, chain/token/recipient/amount checks |
| `PAYMENT-SIGNATURE` | Malformed or replayed payload | size limit, base64 parsing, schema validation, EIP-712 recovery, nonce checks |
| Replay protection | Same authorization reused | `usedNonces`, `inFlightNonces`, contract authorization state |
| Settlement / onchain settlement | Tx hash can be misleading | `simulateContract`, `writeContract`, `waitForTransactionReceipt`, receipt status check |
| Wrong network/token | Payment settles somewhere unintended | CAIP-style network fields and asset/chain validation |
| Generated evidence | Project becomes cluttered or accidentally commits run data | ignored run-history, optional evidence publishing, `simulate:clean`, clean-state audit |
| Public claims | Project may be overstated | functionality matrix, no-production wording, readiness audit |

## Must never be claimed

```txt
production-ready
mainnet-ready facilitator
official x402 SDK replacement
Base Sepolia has been executed
mainnet payment has been executed
```

Use this wording instead:

```txt
Local educational x402-style payments lab with HTTP 402 challenge/retry,
EIP-712 signed payloads, method+URL resource binding, ERC-3009-shaped
local Anvil MockUSDC settlement, negative tests, optional facilitator service,
and clean simulation lifecycle.
```
