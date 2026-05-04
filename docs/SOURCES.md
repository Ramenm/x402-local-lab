# Sources

These are the high-level external references used when shaping the project and documentation.

## Protocol and payment model

- [x402 facilitator concept](https://docs.x402.org/core-concepts/facilitator) — facilitator separation and verify/settle model.
- [Coinbase CDP: how x402 works](https://docs.cdp.coinbase.com/x402/core-concepts/how-it-works) — HTTP 402 challenge/retry, payment validation, and settlement flow.
- [x402 v2 launch notes](https://www.x402.org/writing/x402-v2-launch) — modern `PAYMENT-REQUIRED`, `PAYMENT-SIGNATURE`, and `PAYMENT-RESPONSE` header direction.
- [ERC-3009 specification](https://eips.ethereum.org/EIPS/eip-3009) — `TransferWithAuthorization` field names, validity windows, and nonce model for USDC-style signed transfers.

## Local EVM/runtime tooling

- [Foundry documentation](https://book.getfoundry.sh/) — Forge/Anvil local smart-contract build/test/runtime tooling.
- [viem documentation](https://viem.sh/) — EVM client interactions, transaction submission, and receipt confirmation model used by local settlement helpers.

## Repository and documentation hygiene

- [GitHub repository best practices](https://docs.github.com/en/repositories/creating-and-managing-repositories/best-practices-for-repositories) — README, license, contribution, and repository navigation expectations.
- [GitHub: about README files](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes) — a README should explain why the project is useful, what users can do with it, and how to use it.
- [GitHub Markdown syntax](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax) — Markdown headings and generated document outline behavior.

## Node, package-manager, and supply-chain policy

- [pnpm: working with Git](https://pnpm.io/git) — commit `pnpm-lock.yaml` for consistent installs across development, testing, production, and CI.
- [pnpm install](https://pnpm.io/cli/install) — CI install behavior around lockfiles.
- [pnpm supply-chain security](https://pnpm.io/supply-chain-security) — package-manager guardrails such as exotic transitive dependency blocking and release-age policy.
- [pnpm workspace settings](https://pnpm.io/settings) — workspace configuration reference.

## API and workflow security

- [OWASP REST Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html) — validate request body content type, size, and allowed inputs.
- [OWASP Node.js Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Nodejs_Security_Cheat_Sheet.html) — Node.js request parsing and security guidance.
- [Hono body-limit middleware documentation](https://hono.dev/docs/middleware/builtin/body-limit) — declared and actual body-size guard pattern.
- [GitHub Actions secure use reference](https://docs.github.com/en/actions/reference/security/secure-use) — least-privilege tokens and full-length SHA pinning guidance for Actions.
- [GitHub CodeQL JavaScript/TypeScript query reference](https://docs.github.com/en/code-security/reference/code-scanning/codeql/codeql-queries/javascript-typescript-built-in-queries) — default and security-extended CodeQL analysis coverage.
- [GitHub Dependency Review](https://docs.github.com/code-security/supply-chain-security/understanding-your-software-supply-chain/about-dependency-review) — PR dependency-diff security review and vulnerable dependency blocking.
- [GitHub Dependency Review Action configuration](https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/manage-your-dependency-security/configuring-the-dependency-review-action) — enforcement options such as vulnerability severity thresholds.
- [GitHub Dependabot version updates](https://docs.github.com/en/code-security/how-tos/secure-your-supply-chain/secure-your-dependencies/configuring-dependabot-version-updates) — dependency update automation for npm and GitHub Actions.
- [OpenSSF Scorecard](https://scorecard.dev/) — automated open-source security posture checks.
