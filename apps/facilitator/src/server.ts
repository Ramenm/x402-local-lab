import { serve } from "@hono/node-server";
import { createFacilitatorApp } from "./app";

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

function parseHostEnv(name: string, defaultValue: string): string {
  const raw = process.env[name] ?? defaultValue;
  if (!/^[A-Za-z0-9._:-]{1,255}$/.test(raw)) {
    throw new Error(`${name} must be a safe hostname or IP literal without spaces or control characters`);
  }
  return raw;
}

const PORT = parsePortEnv("LOCAL_FACILITATOR_PORT", 3402);
const HOST = parseHostEnv("LOCAL_FACILITATOR_HOST", "127.0.0.1");

const app = createFacilitatorApp();
const server = serve({ fetch: app.fetch, hostname: HOST, port: PORT });

console.log(`local x402 facilitator service listening on http://${HOST}:${PORT}`);

process.on("SIGINT", () => server.close());
process.on("SIGTERM", () => server.close());
