import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { serve } from "@hono/node-server";
import { createApp } from "@local-x402/api";
import { mockUsdcAbi, OnchainMockUSDCFacilitator } from "@local-x402/facilitator";
import {
  decodeBase64Json,
  encodeBase64Json,
  PAYMENT_REQUIRED_HEADER,
  PAYMENT_RESPONSE_HEADER,
  PAYMENT_SIGNATURE_HEADER,
  assertPositiveSafeChainId,
  parseUint256String,
  type Address,
  type PaymentRequired,
  buildHttpResource
} from "@local-x402/shared";
import { createPublicClient, createWalletClient, defineChain, formatUnits, http, isAddress } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { buildPaymentPayload } from "./buildPayment";

function parsePortEnv(name: string, defaultValue: number): number {
  const raw = process.env[name] ?? String(defaultValue);
  if (!/^[1-9][0-9]*$/.test(raw)) {
    throw new Error(`${name} must be an integer TCP port between 1 and 65535`);
  }
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > 65_535) {
    throw new Error(`${name} must be an integer TCP port between 1 and 65535`);
  }
  return value;
}

function parseChainIdEnv(name: string, defaultValue: number): number {
  const raw = process.env[name] ?? String(defaultValue);
  if (!/^[1-9][0-9]*$/.test(raw)) throw new Error(`${name} must be a positive integer EIP-155 chain id`);
  const value = Number(raw);
  assertPositiveSafeChainId(value);
  return value;
}

function isLoopbackHost(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1" || hostname === "[::1]";
}

function parseLocalHttpUrlEnv(name: string, defaultValue: string): string {
  const raw = process.env[name] ?? defaultValue;
  if (raw.trim() !== raw || raw.length === 0) throw new Error(`${name} must be a non-empty local Anvil RPC URL without surrounding whitespace`);
  const url = new URL(raw);
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error(`${name} must use http or https`);
  if (url.username || url.password) throw new Error(`${name} must not contain credentials`);
  if (!isLoopbackHost(url.hostname)) throw new Error(`${name} must point to a local loopback Anvil RPC URL`);
  if (!url.port) throw new Error(`${name} must include an explicit TCP port for the local Anvil RPC URL`);
  if (url.pathname !== "/" || url.search || url.hash) throw new Error(`${name} must be a plain local Anvil RPC origin without path, query, or fragment`);
  return url.toString();
}

function parsePositiveUintEnv(name: string, defaultValue: string): string {
  const raw = process.env[name] ?? defaultValue;
  const value = parseUint256String(raw, name);
  if (value <= 0n) throw new Error(`${name} must be greater than zero`);
  return raw;
}

function parsePrivateKeyEnv(name: string, defaultValue: `0x${string}`): `0x${string}` {
  const raw = process.env[name] ?? defaultValue;
  if (!/^0x[a-fA-F0-9]{64}$/.test(raw)) throw new Error(`${name} must be a 32-byte hex private key`);
  if (/^0x0{64}$/i.test(raw)) throw new Error(`${name} must not be the zero private key`);
  return raw as `0x${string}`;
}

function parseAddressEnv(name: string, defaultValue: Address): Address {
  const raw = process.env[name] ?? defaultValue;
  if (!isAddress(raw)) throw new Error(`${name} must be a valid EVM address`);
  return raw as Address;
}

const RPC_URL = parseLocalHttpUrlEnv("ANVIL_RPC_URL", "http://127.0.0.1:8545");
const CHAIN_ID = parseChainIdEnv("ANVIL_CHAIN_ID", 31337);
const PORT = parsePortEnv("LOCAL_API_PORT", 4021);
const BASE_URL = `http://127.0.0.1:${PORT}`;
const PRICE_UNITS = parsePositiveUintEnv("LOCAL_PRICE_UNITS", "1000"); // 0.001 mUSDC with 6 decimals
const MINT_UNITS = parseUint256String(parsePositiveUintEnv("LOCAL_MINT_UNITS", "1000000000"), "LOCAL_MINT_UNITS"); // 1,000 mUSDC

if (MINT_UNITS < parseUint256String(PRICE_UNITS, "LOCAL_PRICE_UNITS")) {
  throw new Error("LOCAL_MINT_UNITS must be greater than or equal to LOCAL_PRICE_UNITS");
}

const DEPLOYER_PRIVATE_KEY = parsePrivateKeyEnv(
  "DEMO_DEPLOYER_PRIVATE_KEY",
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"
);
const BUYER_PRIVATE_KEY = parsePrivateKeyEnv(
  "DEMO_BUYER_PRIVATE_KEY",
  "0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d"
);
const SETTLER_PRIVATE_KEY = parsePrivateKeyEnv(
  "DEMO_SETTLER_PRIVATE_KEY",
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"
);
const SELLER_ADDRESS = parseAddressEnv("DEMO_SELLER_ADDRESS", "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC");

function localChain() {
  return defineChain({
    id: CHAIN_ID,
    name: `anvil-${CHAIN_ID}`,
    nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
    rpcUrls: { default: { http: [RPC_URL] } }
  });
}

async function findRepoRoot(startDir = process.cwd()): Promise<string> {
  let dir = startDir;
  while (true) {
    try {
      await access(path.join(dir, "pnpm-workspace.yaml"));
      return dir;
    } catch {
      const parent = path.dirname(dir);
      if (parent === dir) {
        throw new Error(`Cannot find repo root from ${startDir}; expected pnpm-workspace.yaml somewhere above cwd.`);
      }
      dir = parent;
    }
  }
}

async function assertAnvilOnline(publicClient: ReturnType<typeof createPublicClient>) {
  try {
    await publicClient.getBlockNumber();
  } catch (error) {
    throw new Error(
      `Cannot reach Anvil at ${RPC_URL}. Start it in another terminal: anvil --chain-id ${CHAIN_ID}. Details: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }
}

async function loadMockUsdcArtifact() {
  const repoRoot = await findRepoRoot();
  const artifactPath =
    process.env.MOCK_USDC_ARTIFACT ?? path.join(repoRoot, "contracts/out/MockUSDC.sol/MockUSDC.json");
  try {
    const artifact = JSON.parse(await readFile(artifactPath, "utf8"));
    const rawBytecode = artifact.bytecode?.object ?? artifact.bytecode;
    const bytecode = rawBytecode as `0x${string}` | undefined;
    if (!bytecode || bytecode === "0x") throw new Error("artifact bytecode missing");
    return { bytecode };
  } catch (error) {
    throw new Error(
      `Cannot load MockUSDC forge artifact. Run: cd contracts && forge build. Expected: ${artifactPath}. Details: ${
        error instanceof Error ? error.message : String(error)
      }`
    );
  }
}

async function deployAndFundMockUSDC() {
  const chain = localChain();
  const publicClient = createPublicClient({ chain, transport: http(RPC_URL) });
  await assertAnvilOnline(publicClient);

  const deployer = privateKeyToAccount(DEPLOYER_PRIVATE_KEY);
  const buyer = privateKeyToAccount(BUYER_PRIVATE_KEY);
  const sellerAddress = SELLER_ADDRESS;
  const walletClient = createWalletClient({ account: deployer, chain, transport: http(RPC_URL) });

  const { bytecode } = await loadMockUsdcArtifact();
  const deployHash = await walletClient.deployContract({ abi: mockUsdcAbi, bytecode });
  const deployReceipt = await publicClient.waitForTransactionReceipt({ hash: deployHash });
  if (deployReceipt.status !== "success") throw new Error(`MockUSDC deployment failed: ${deployReceipt.status}`);
  const tokenAddress = deployReceipt.contractAddress as Address | null;
  if (!tokenAddress) throw new Error("MockUSDC contractAddress missing in deployment receipt");

  const mintHash = await walletClient.writeContract({
    address: tokenAddress,
    abi: mockUsdcAbi,
    functionName: "mint",
    args: [buyer.address, MINT_UNITS]
  });
  const mintReceipt = await publicClient.waitForTransactionReceipt({ hash: mintHash });
  if (mintReceipt.status !== "success") throw new Error(`MockUSDC mint failed: ${mintReceipt.status}`);

  return { publicClient, tokenAddress, buyer, sellerAddress, deployHash, mintHash };
}

async function saveRunHistory(entry: unknown) {
  const repoRoot = await findRepoRoot();
  const dir = path.join(repoRoot, "run-history/local-anvil");
  await mkdir(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const file = path.join(dir, `${stamp}.json`);
  await writeFile(file, `${JSON.stringify(entry, null, 2)}\n`, "utf8");
  return file;
}

async function main() {
  const { publicClient, tokenAddress, buyer, sellerAddress, deployHash, mintHash } = await deployAndFundMockUSDC();
  const facilitator = new OnchainMockUSDCFacilitator({
    rpcUrl: RPC_URL,
    chainId: CHAIN_ID,
    settlerPrivateKey: SETTLER_PRIVATE_KEY
  });

  const sellerBalanceBefore = (await publicClient.readContract({
    address: tokenAddress,
    abi: mockUsdcAbi,
    functionName: "balanceOf",
    args: [sellerAddress]
  })) as bigint;

  const app = createApp({
    facilitator,
    payment: {
      network: `eip155:${CHAIN_ID}`,
      amount: PRICE_UNITS,
      payTo: sellerAddress,
      asset: tokenAddress,
      resource: buildHttpResource("GET", `${BASE_URL}/premium`)
    }
  });

  const server = serve({ fetch: app.fetch, port: PORT });
  let settlementResponse: unknown = null;
  let unpaidStatus = 0;
  let paidStatus = 0;

  try {
    console.log("[1] Anvil RPC", RPC_URL, "chain", CHAIN_ID);
    console.log("[2] MockUSDC deployed", tokenAddress, "deployTx", deployHash);
    console.log("[3] Buyer funded", buyer.address, "mintTx", mintHash, "amount", formatUnits(MINT_UNITS, 6), "mUSDC");
    console.log("[4] API started", BASE_URL);

    const first = await fetch(`${BASE_URL}/premium`);
    unpaidStatus = first.status;
    console.log("[5] GET /premium without payment ->", unpaidStatus);
    const paymentRequiredHeader = first.headers.get(PAYMENT_REQUIRED_HEADER);
    if (!paymentRequiredHeader) throw new Error("PAYMENT-REQUIRED header missing");

    const paymentRequired = decodeBase64Json<PaymentRequired>(paymentRequiredHeader);
    const requirement = paymentRequired.accepts[0];
    if (!requirement) throw new Error("No payment requirement returned");
    console.log("[6] requirement", requirement);

    const paymentPayload = await buildPaymentPayload(buyer, requirement);
    console.log("[7] buyer signed local binding + MockUSDC authorization", {
      nonce: paymentPayload.payload.authorization.nonce,
      value: paymentPayload.payload.authorization.amount,
      validBefore: paymentPayload.payload.authorization.validBefore
    });

    const paid = await fetch(`${BASE_URL}/premium`, {
      headers: { [PAYMENT_SIGNATURE_HEADER]: encodeBase64Json(paymentPayload) }
    });
    paidStatus = paid.status;
    console.log("[8] GET /premium with PAYMENT-SIGNATURE ->", paid.status);

    const paymentResponseHeader = paid.headers.get(PAYMENT_RESPONSE_HEADER);
    if (paymentResponseHeader) {
      settlementResponse = decodeBase64Json(paymentResponseHeader);
      console.log("[9] PAYMENT-RESPONSE", settlementResponse);
    }

    const body = await paid.json();
    console.log("[10] body", body);

    const sellerBalanceAfter = (await publicClient.readContract({
      address: tokenAddress,
      abi: mockUsdcAbi,
      functionName: "balanceOf",
      args: [sellerAddress]
    })) as bigint;

    const sellerDelta = sellerBalanceAfter - sellerBalanceBefore;
    const expectedDelta = BigInt(PRICE_UNITS);
    const historyFile = await saveRunHistory({
      date: new Date().toISOString(),
      mode: "local-anvil",
      rpcUrl: RPC_URL,
      chainId: CHAIN_ID,
      tokenAddress,
      buyer: buyer.address,
      seller: sellerAddress,
      priceUnits: PRICE_UNITS,
      sellerBalanceBefore: sellerBalanceBefore.toString(),
      sellerBalanceAfter: sellerBalanceAfter.toString(),
      sellerDelta: sellerDelta.toString(),
      expectedDelta: expectedDelta.toString(),
      unpaidStatus,
      paidStatus,
      settlementResponse
    });

    console.log("[11] seller balance before/after", sellerBalanceBefore.toString(), "->", sellerBalanceAfter.toString());
    console.log("[12] seller delta", sellerDelta.toString(), "expected", expectedDelta.toString());
    console.log("[13] run history saved", historyFile);

    if (paidStatus !== 200) throw new Error(`Expected paid request to return 200, got ${paidStatus}`);
    if (sellerDelta !== expectedDelta) {
      throw new Error(`Expected seller balance delta ${expectedDelta.toString()}, got ${sellerDelta.toString()}`);
    }
  } finally {
    server.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
