import { isAddress, keccak256, toBytes } from "viem";
import { isUint256String, parseEip155ChainId } from "./eip712";
import type { Hex, PaymentRequirement } from "./types";

export const DEFAULT_PREMIUM_RESOURCE_URL = "http://localhost/premium";

const HTTP_METHOD_RE = /^[A-Z][A-Z0-9_-]{0,31}$/;
const FORBIDDEN_HTTP_METHODS = new Set(["CONNECT", "TRACE"]);
const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/;
const PERCENT_ENCODED_CONTROL_RE = /%(?:0[0-9a-f]|1[0-9a-f]|7f)/i;
const HEX_32_RE = /^0x[a-fA-F0-9]{64}$/;
const WHITESPACE_RE = /\s/;
const SAFE_MIME_TYPE_RE = /^[a-z0-9][a-z0-9.+-]{0,127}\/[a-z0-9][a-z0-9.+-]{0,127}$/i;
export const MAX_RESOURCE_LENGTH = 2_048;
export const MAX_REQUIREMENT_TEXT_LENGTH = 1_024;

const PAYMENT_REQUIREMENT_KEYS = new Set([
  "scheme",
  "network",
  "maxAmountRequired",
  "resource",
  "resourceHash",
  "paymentRequirementHash",
  "description",
  "mimeType",
  "payTo",
  "asset",
  "maxTimeoutSeconds"
]);

function assertNoControlChars(value: string, fieldName: string): void {
  if (CONTROL_CHARS_RE.test(value)) throw new Error(`${fieldName} must not contain control characters`);
}

function assertNoEncodedControlChars(value: string, fieldName: string): void {
  if (PERCENT_ENCODED_CONTROL_RE.test(value)) {
    throw new Error(`${fieldName} must not contain percent-encoded control characters`);
  }
}

function assertRequiredBytes32(value: unknown, fieldName: string): asserts value is Hex {
  if (typeof value !== "string" || !HEX_32_RE.test(value)) {
    throw new Error(`${fieldName} must be a bytes32 hex string`);
  }
}

function assertOptionalBytes32(value: unknown, fieldName: string): void {
  if (value !== undefined) assertRequiredBytes32(value, fieldName);
}

function assertAddressField(value: unknown, fieldName: string): asserts value is `0x${string}` {
  if (typeof value !== "string" || !isAddress(value)) throw new Error(`${fieldName} must be a valid address`);
}

function assertPositiveSafeIntegerField(value: unknown, fieldName: string): asserts value is number {
  if (!Number.isSafeInteger(value) || Number(value) <= 0) throw new Error(`${fieldName} must be a positive safe integer`);
}

function assertOnlyKnownPaymentRequirementFields(value: object): void {
  for (const key of Object.keys(value)) {
    if (!PAYMENT_REQUIREMENT_KEYS.has(key)) throw new Error(`payment requirement contains unexpected field: ${key}`);
  }
}

function assertSafeMimeType(value: string): void {
  if (!SAFE_MIME_TYPE_RE.test(value)) throw new Error("mimeType must be a simple media type like application/json");
}

function assertNoDuplicateQueryKeys(url: URL, fieldName: string): void {
  const seen = new Set<string>();
  for (const key of url.searchParams.keys()) {
    if (seen.has(key)) throw new Error(`${fieldName} must not contain duplicate query parameter keys`);
    seen.add(key);
  }
}

function assertBoundedText(value: unknown, fieldName: string, maxLength = MAX_REQUIREMENT_TEXT_LENGTH): asserts value is string {
  if (typeof value !== "string") throw new Error(`${fieldName} must be a string`);
  if (!value.trim()) throw new Error(`${fieldName} must be non-empty`);
  if (value.length > maxLength) throw new Error(`${fieldName} is too long`);
  assertNoControlChars(value, fieldName);
}


function assertCanonicalResourceString(resource: string): void {
  const separator = resource.indexOf(" ");
  if (separator <= 0) throw new Error("resource must be METHOD target");
  const method = resource.slice(0, separator);
  const target = resource.slice(separator + 1);
  if (!target) throw new Error("resource must include a target");

  let canonical: string;
  if (/^https?:/i.test(target)) {
    canonical = buildHttpResource(method, target);
  } else if (target.startsWith("/")) {
    canonical = buildPathResource(method, target);
  } else {
    throw new Error("resource target must be an http(s) URL or absolute path");
  }

  if (canonical !== resource) throw new Error("resource must be canonical METHOD + target");
}

function assertPaymentRequirementInput(
  input: Omit<PaymentRequirement, "resourceHash" | "paymentRequirementHash"> & {
    resourceHash?: Hex;
    paymentRequirementHash?: Hex;
  }
): void {
  if (typeof input !== "object" || input === null || Array.isArray(input)) throw new Error("payment requirement must be an object");
  assertOnlyKnownPaymentRequirementFields(input);
  if (input.scheme !== "exact") throw new Error("payment requirement scheme must be exact");
  if (typeof input.network !== "string") throw new Error("payment requirement network must be a string");
  try {
    parseEip155ChainId(input.network);
  } catch {
    throw new Error("payment requirement network must be a valid eip155 id");
  }

  if (!isUint256String(input.maxAmountRequired)) throw new Error("maxAmountRequired must be a uint256 string");
  if (BigInt(input.maxAmountRequired) <= 0n) throw new Error("maxAmountRequired must be greater than zero");

  assertBoundedText(input.resource, "resource", MAX_RESOURCE_LENGTH);
  assertCanonicalResourceString(input.resource);
  assertBoundedText(input.description, "description");
  assertBoundedText(input.mimeType, "mimeType");
  assertSafeMimeType(input.mimeType);

  if (!isAddress(input.payTo)) throw new Error("payTo must be a valid address");
  if (!isAddress(input.asset)) throw new Error("asset must be a valid address");
  if (!Number.isSafeInteger(input.maxTimeoutSeconds) || input.maxTimeoutSeconds <= 0) {
    throw new Error("maxTimeoutSeconds must be a positive safe integer");
  }
}

function assertNoSurroundingWhitespace(value: string, fieldName: string): void {
  if (value.trim() !== value) throw new Error(`${fieldName} must not contain surrounding whitespace`);
}

function normalizeMethod(method: string): string {
  if (typeof method !== "string") throw new Error("resource method must be a string");
  assertNoSurroundingWhitespace(method, "resource method");
  const normalizedMethod = method.toUpperCase();
  if (!HTTP_METHOD_RE.test(normalizedMethod)) throw new Error("resource method must be a safe HTTP method token");
  if (FORBIDDEN_HTTP_METHODS.has(normalizedMethod)) throw new Error("resource method is not allowed");
  return normalizedMethod;
}

export function buildPathResource(method: string, path: string): string {
  if (typeof path !== "string") throw new Error("path resource must be a string");
  assertNoSurroundingWhitespace(path, "path resource");
  const trimmed = path;
  assertNoControlChars(trimmed, "path resource");
  assertNoEncodedControlChars(trimmed, "path resource");
  if (!trimmed.startsWith("/")) throw new Error("path resource must start with /");
  if (trimmed.startsWith("//")) throw new Error("path resource must not be a protocol-relative URL");
  if (trimmed.includes("#")) throw new Error("path resource must not include a fragment");
  if (WHITESPACE_RE.test(trimmed)) throw new Error("path resource must not contain whitespace; percent-encode spaces as %20");
  assertNoDuplicateQueryKeys(new URL(trimmed, "http://local-x402.invalid"), "path resource");
  return `${normalizeMethod(method)} ${trimmed}`;
}

export function buildHttpResource(method: string, urlValue: string): string {
  if (typeof urlValue !== "string") throw new Error("resource URL must be a string");
  assertNoSurroundingWhitespace(urlValue, "resource URL");
  const trimmed = urlValue;
  assertNoControlChars(trimmed, "resource URL");
  if (WHITESPACE_RE.test(trimmed)) throw new Error("resource URL must not contain raw whitespace; percent-encode spaces as %20");
  assertNoEncodedControlChars(trimmed, "resource URL");
  const url = new URL(trimmed);
  if (url.hash) throw new Error("resource URL must not include a fragment");
  url.protocol = url.protocol.toLowerCase();
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("resource URL must use http or https");
  if (url.username || url.password) throw new Error("resource URL must not contain credentials");
  url.hostname = url.hostname.toLowerCase();
  assertNoDuplicateQueryKeys(url, "resource URL");

  return `${normalizeMethod(method)} ${url.toString()}`;
}

export function canonicalResource(method: string, urlOrPath: string): string {
  if (typeof urlOrPath !== "string") throw new Error("resource URL is required");
  assertNoSurroundingWhitespace(urlOrPath, "resource target");
  const trimmed = urlOrPath;
  if (!trimmed) throw new Error("resource URL is required");
  try {
    return buildHttpResource(method, trimmed);
  } catch (error) {
    if (trimmed.startsWith("/")) return buildPathResource(method, trimmed);
    throw error;
  }
}

export function hashString(value: string): Hex {
  return keccak256(toBytes(value)) as Hex;
}

export function hashResource(resource: string): Hex {
  return hashString(resource);
}

export type PaymentRequirementHashInput = Omit<PaymentRequirement, "paymentRequirementHash"> & {
  paymentRequirementHash?: Hex;
};

/**
 * Deterministic JSON over the security-relevant payment requirement fields.
 * The self-referential paymentRequirementHash field is intentionally excluded.
 */
export function canonicalPaymentRequirement(requirement: PaymentRequirementHashInput): string {
  assertRequiredBytes32(requirement.resourceHash, "resourceHash");
  assertAddressField(requirement.payTo, "payTo");
  assertAddressField(requirement.asset, "asset");
  assertPositiveSafeIntegerField(requirement.maxTimeoutSeconds, "maxTimeoutSeconds");

  return JSON.stringify({
    scheme: requirement.scheme,
    network: requirement.network,
    maxAmountRequired: requirement.maxAmountRequired,
    resource: requirement.resource,
    resourceHash: requirement.resourceHash.toLowerCase(),
    description: requirement.description,
    mimeType: requirement.mimeType,
    payTo: requirement.payTo.toLowerCase(),
    asset: requirement.asset.toLowerCase(),
    maxTimeoutSeconds: requirement.maxTimeoutSeconds
  });
}

export function canonicalPaymentRequirementHash(requirement: PaymentRequirementHashInput): Hex {
  return hashString(canonicalPaymentRequirement(requirement));
}

export const hashPaymentRequirement = canonicalPaymentRequirementHash;

export function makeResourceBoundRequirement(
  input: Omit<PaymentRequirement, "resourceHash" | "paymentRequirementHash"> & {
    resourceHash?: Hex;
    paymentRequirementHash?: Hex;
  }
): PaymentRequirement {
  assertPaymentRequirementInput(input);
  assertOptionalBytes32(input.resourceHash, "resourceHash");
  assertOptionalBytes32(input.paymentRequirementHash, "paymentRequirementHash");

  const expectedResourceHash = hashResource(input.resource);
  if (input.resourceHash && input.resourceHash.toLowerCase() !== expectedResourceHash.toLowerCase()) {
    throw new Error("resourceHash does not match resource");
  }

  const resourceHash = expectedResourceHash;
  const withoutRequirementHash = { ...input, resourceHash };
  const expectedRequirementHash = canonicalPaymentRequirementHash(withoutRequirementHash);
  if (input.paymentRequirementHash && input.paymentRequirementHash.toLowerCase() !== expectedRequirementHash.toLowerCase()) {
    throw new Error("paymentRequirementHash does not match payment requirement");
  }

  const paymentRequirementHash = expectedRequirementHash;
  return {
    ...withoutRequirementHash,
    paymentRequirementHash
  };
}
