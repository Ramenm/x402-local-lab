#!/usr/bin/env node
import { spawn, spawnSync } from "node:child_process";

function parsePositiveSafeIntegerEnv(name, defaultValue) {
  const raw = process.env[name] ?? String(defaultValue);
  if (!/^[1-9][0-9]*$/.test(raw)) throw new Error(`${name} must be a positive integer`);
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value <= 0) throw new Error(`${name} must be a positive safe integer`);
  return String(value);
}

function isLoopbackHost(hostname) {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1" || hostname === "[::1]";
}

function parseRpcUrlEnv(name, defaultValue) {
  const raw = process.env[name] ?? defaultValue;
  const url = new URL(raw);
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error(`${name} must use http or https`);
  if (url.username || url.password) throw new Error(`${name} must not contain credentials`);
  if (!isLoopbackHost(url.hostname)) throw new Error(`${name} must point to a local loopback Anvil RPC URL`);
  if (!url.port) throw new Error(`${name} must include an explicit TCP port for the local Anvil RPC URL`);
  if (url.pathname !== "/" || url.search || url.hash) throw new Error(`${name} must be a plain local Anvil RPC origin without path, query, or fragment`);
  return url;
}

const RPC_URL_OBJECT = parseRpcUrlEnv("ANVIL_RPC_URL", "http://127.0.0.1:8545");
const RPC_URL = RPC_URL_OBJECT.toString();
const CHAIN_ID = parsePositiveSafeIntegerEnv("ANVIL_CHAIN_ID", "31337");

function assertCommand(command, help) {
  const result = spawnSync(command, ["--version"], {
    stdio: "ignore",
    shell: process.platform === "win32"
  });
  if (result.error || result.status !== 0) {
    const reason = result.error ? result.error.message : `exit ${result.status}`;
    throw new Error(`Required command not available: ${command} (${reason}). ${help}`);
  }
}

function run(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: "inherit", shell: process.platform === "win32", ...options });
    child.on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${command} ${args.join(" ")} exited with ${code}`))));
    child.on("error", reject);
  });
}

function waitForExit(child, timeoutMs = 5_000) {
  if (child.exitCode !== null || child.signalCode !== null) return Promise.resolve();
  return new Promise((resolve) => {
    let resolved = false;
    const done = () => {
      if (resolved) return;
      resolved = true;
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(done, timeoutMs);
    child.once("exit", done);
  });
}

async function stopProcessTree(child) {
  if (!child.pid || child.exitCode !== null || child.signalCode !== null) return;

  if (process.platform === "win32") {
    // On Windows, killing only the shell wrapper can leave anvil.exe alive and
    // keep stdout/stderr pipes open, which hangs final:local after a successful
    // demo. taskkill /T terminates the whole process tree deterministically.
    spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
  } else {
    child.kill("SIGTERM");
  }

  await waitForExit(child);

  if (child.exitCode === null && child.signalCode === null) {
    child.kill("SIGKILL");
    await waitForExit(child, 2_000);
  }
}

async function waitForRpc(url, timeoutMs = 20_000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_blockNumber", params: [] })
      });
      const body = await res.json();
      if (body.result) return;
    } catch {
      // keep polling until timeout
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Anvil did not become ready at ${url}`);
}

async function main() {
  assertCommand("forge", "Install Foundry: curl -L https://foundry.paradigm.xyz | bash && foundryup");
  assertCommand("anvil", "Install Foundry: curl -L https://foundry.paradigm.xyz | bash && foundryup");
  assertCommand("pnpm", "Enable Corepack or install pnpm 10.33.2 before running demo:full.");

  console.log("[demo:full] forge build");
  await run("forge", ["build"], { cwd: "contracts" });

  console.log(`[demo:full] starting anvil --chain-id ${CHAIN_ID}`);
  const anvil = spawn("anvil", ["--chain-id", CHAIN_ID, "--port", RPC_URL_OBJECT.port || "8545"], {
    stdio: ["ignore", "pipe", "pipe"],
    shell: false
  });

  anvil.stdout.on("data", (chunk) => process.stdout.write(`[anvil] ${chunk}`));
  anvil.stderr.on("data", (chunk) => process.stderr.write(`[anvil] ${chunk}`));
  anvil.on("error", (error) => {
    console.error(`[demo:full] failed to start anvil: ${error.message}`);
  });

  try {
    await waitForRpc(RPC_URL);
    console.log("[demo:full] anvil ready; running demo:anvil");
    await run("pnpm", ["--filter", "@local-x402/agent", "demo:anvil"], { cwd: process.cwd() });
    console.log("[demo:full] success");
  } finally {
    await stopProcessTree(anvil);
  }
}

main().catch((error) => {
  console.error("[demo:full] failed:", error instanceof Error ? error.message : String(error));
  process.exit(1);
});
