# Real-money smoke-test template

Status: not executed by default.

Rules:

```txt
Use a fresh buyer wallet.
Use a tiny amount only.
Do not use the local facilitator for real-money mainnet.
Use production/official facilitator infrastructure.
Do not commit private keys, API keys, raw .env files, or screenshots with secrets.
```

```txt
Date:
Network: eip155:8453
Token: USDC
Price:
Buyer wallet: masked
Seller wallet:
Facilitator:
Endpoint: GET /premium
Result: 402 -> payment -> 200
Tx hash:
Known risks:
```
