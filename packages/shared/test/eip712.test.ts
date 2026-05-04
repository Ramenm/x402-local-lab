import { describe, expect, it } from "vitest";
import {
  canonicalPaymentRequirement,
  buildHttpResource,
  buildPathResource,
  hashPaymentRequirement,
  makeLocalDomain,
  makeMockUsdcDomain,
  makeResourceBoundRequirement,
  parseEip155ChainId,
  isUint256String,
  toTypedDataMessage,
  type LocalPaymentAuthorization
} from "../src";

describe("EIP-712 helpers", () => {
  it("bounds uint256 numeric strings", () => {
    expect(isUint256String("0")).toBe(true);
    expect(isUint256String("115792089237316195423570985008687907853269984665640564039457584007913129639935")).toBe(true);
    expect(isUint256String("115792089237316195423570985008687907853269984665640564039457584007913129639936")).toBe(false);
    expect(isUint256String("01")).toBe(false);
    expect(isUint256String("-1")).toBe(false);
  });
  it("parses CAIP-2 eip155 network ids", () => {
    expect(parseEip155ChainId("eip155:31337")).toBe(31337);
    expect(parseEip155ChainId("eip155:8453")).toBe(8453);
  });

  it("rejects invalid eip155 network ids", () => {
    expect(() => parseEip155ChainId("eip155:0" as `eip155:${number}`)).toThrow("Invalid eip155 network");
    expect(() => parseEip155ChainId("eip155:-1" as `eip155:${number}`)).toThrow("Invalid eip155 network");
    expect(() => parseEip155ChainId("eip155:NaN" as `eip155:${number}`)).toThrow("Invalid eip155 network");
    expect(() => parseEip155ChainId("foo:31337" as `eip155:${number}`)).toThrow("Invalid eip155 network");
    expect(() => parseEip155ChainId("eip155:31337:extra" as `eip155:${number}`)).toThrow("Invalid eip155 network");
    expect(() => parseEip155ChainId("eip155:01" as `eip155:${number}`)).toThrow("Invalid eip155 network");
  });

  it("rejects unsafe chain IDs when building EIP-712 domains directly", () => {
    expect(() => makeLocalDomain(0)).toThrow("Invalid EIP-155 chain id");
    expect(() => makeLocalDomain(Number.NaN)).toThrow("Invalid EIP-155 chain id");
    expect(() => makeMockUsdcDomain(Number.MAX_SAFE_INTEGER + 1, "0x2222222222222222222222222222222222222222")).toThrow(
      "Invalid EIP-155 chain id"
    );
    expect(() => makeMockUsdcDomain(31337, "0xnot-an-address" as `0x${string}`)).toThrow("verifyingContract must be a valid EVM address");
  });

  it("builds canonical resource bindings", () => {
    expect(buildPathResource("get", "/premium")).toBe("GET /premium");
    expect(buildHttpResource("GET", "http://127.0.0.1:4020/premium?plan=demo")).toBe(
      "GET http://127.0.0.1:4020/premium?plan=demo"
    );
  });

  it("normalizes full URL resource bindings before hashing", () => {
    expect(buildHttpResource("get", "HTTP://Example.COM:80/premium?b=2&a=1")).toBe("GET http://example.com/premium?b=2&a=1");
    expect(() => buildHttpResource("get", "http://example.com/premium#fragment")).toThrow("fragment");
    expect(() => buildHttpResource("post", "https://User@Example.COM/premium?z=2&z=1")).toThrow("credentials");
    expect(() => buildHttpResource("get", "https://example.com/premium?plan=basic&plan=pro")).toThrow("duplicate query parameter keys");
    expect(() => buildHttpResource("get", "ftp://example.com/premium")).toThrow("http or https");
    expect(() => buildPathResource("GET POST", "/premium")).toThrow("HTTP method token");
    expect(() => buildPathResource("GET", "//evil.example/premium")).toThrow("protocol-relative URL");
    expect(() => buildPathResource("GET", "/premium#fragment")).toThrow("fragment");
    expect(() => buildPathResource("GET", "/premium?plan=basic&plan=pro")).toThrow("duplicate query parameter keys");
    expect(() => buildPathResource("GET", "/premium\n/admin")).toThrow("control characters");
    expect(() => buildPathResource("GET", "/premium plan")).toThrow("path resource must not contain whitespace");
    expect(() => buildPathResource("TRACE", "/premium")).toThrow("resource method is not allowed");
    expect(() => buildHttpResource("CONNECT", "https://example.com/premium")).toThrow("resource method is not allowed");
    expect(() => buildPathResource("GET", "/premium%00")).toThrow("percent-encoded control characters");
    expect(() => buildHttpResource("GET", "https://example.com/premium%0Adebug")).toThrow("percent-encoded control characters");
    expect(() => buildPathResource(" GET", "/premium")).toThrow("surrounding whitespace");
    expect(() => buildPathResource("GET", " /premium")).toThrow("surrounding whitespace");
    expect(() => buildHttpResource("GET", "https://example.com/premium ")).toThrow("surrounding whitespace");
    expect(() => buildHttpResource("GET", "https://example.com/premium plan")).toThrow("raw whitespace");
  });

  it("rejects invalid payment requirement inputs before hashing", () => {
    const baseInput = {
      scheme: "exact" as const,
      network: "eip155:31337" as const,
      maxAmountRequired: "1000",
      resource: "GET http://127.0.0.1:4020/premium",
      description: "Premium local demo data",
      mimeType: "application/json",
      payTo: "0x2222222222222222222222222222222222222222" as const,
      asset: "0x3333333333333333333333333333333333333333" as const,
      maxTimeoutSeconds: 60
    };

    expect(() => makeResourceBoundRequirement({ ...baseInput, network: "foo:31337" as `eip155:${number}` })).toThrow("valid eip155");
    expect(() => makeResourceBoundRequirement({ ...baseInput, maxAmountRequired: "not-a-number" })).toThrow("uint256 string");
    expect(() => makeResourceBoundRequirement({ ...baseInput, maxAmountRequired: "0" })).toThrow("greater than zero");
    expect(() => makeResourceBoundRequirement({ ...baseInput, resource: "GET /premium\n/admin" })).toThrow("control characters");
    expect(() => makeResourceBoundRequirement({ ...baseInput, resource: "GET /premium plan" })).toThrow("path resource must not contain whitespace");
    expect(() => makeResourceBoundRequirement({ ...baseInput, resource: "get http://127.0.0.1:4020/premium" })).toThrow("resource must be canonical");
    expect(() => makeResourceBoundRequirement({ ...baseInput, resource: "GET premium" })).toThrow("http(s) URL or absolute path");
    expect(() => makeResourceBoundRequirement({ ...baseInput, description: "" })).toThrow("description must be non-empty");
    expect(() => makeResourceBoundRequirement({ ...baseInput, mimeType: "not-a-mime-type" })).toThrow("mimeType must be a simple media type");
    expect(() => makeResourceBoundRequirement({ ...baseInput, payTo: "0xnot-an-address" as `0x${string}` })).toThrow("valid address");
    expect(() => makeResourceBoundRequirement({ ...baseInput, callbackUrl: "https://evil.example" } as unknown as typeof baseInput)).toThrow(
      "unexpected field"
    );
    expect(() => makeResourceBoundRequirement({ ...baseInput, maxTimeoutSeconds: Number.MAX_SAFE_INTEGER + 1 })).toThrow("positive safe integer");
    expect(() => makeResourceBoundRequirement({ ...baseInput, resourceHash: "not-a-hash" as `0x${string}` })).toThrow("resourceHash must be a bytes32");
    expect(() => makeResourceBoundRequirement({ ...baseInput, paymentRequirementHash: "not-a-hash" as `0x${string}` })).toThrow(
      "paymentRequirementHash must be a bytes32"
    );
    expect(() => makeResourceBoundRequirement({ ...baseInput, resourceHash: 42 } as unknown as typeof baseInput)).toThrow("resourceHash must be a bytes32");
  });

  it("rejects malformed canonical payment requirement hash inputs without TypeError leakage", () => {
    const baseInput = {
      scheme: "exact" as const,
      network: "eip155:31337" as const,
      maxAmountRequired: "1000",
      resource: "GET http://127.0.0.1:4020/premium",
      description: "Premium local demo data",
      mimeType: "application/json",
      payTo: "0x2222222222222222222222222222222222222222" as const,
      asset: "0x3333333333333333333333333333333333333333" as const,
      maxTimeoutSeconds: 60
    };
    const requirement = makeResourceBoundRequirement(baseInput);

    expect(() => canonicalPaymentRequirement({ ...requirement, resourceHash: undefined as unknown as `0x${string}` })).toThrow(
      "resourceHash must be a bytes32"
    );
    expect(() => canonicalPaymentRequirement({ ...requirement, payTo: "not-an-address" as `0x${string}` })).toThrow("payTo must be a valid address");
    expect(() => canonicalPaymentRequirement({ ...requirement, asset: "not-an-address" as `0x${string}` })).toThrow("asset must be a valid address");
    expect(() => canonicalPaymentRequirement({ ...requirement, maxTimeoutSeconds: 0 })).toThrow("maxTimeoutSeconds must be a positive safe integer");
  });

  it("hashes payment requirements deterministically and excludes the hash field itself", () => {
    const requirement = makeResourceBoundRequirement({
      scheme: "exact",
      network: "eip155:31337",
      maxAmountRequired: "1000",
      resource: "GET http://127.0.0.1:4020/premium",
      description: "Premium local demo data",
      mimeType: "application/json",
      payTo: "0x2222222222222222222222222222222222222222",
      asset: "0x3333333333333333333333333333333333333333",
      maxTimeoutSeconds: 60
    });

    expect(hashPaymentRequirement({ ...requirement, paymentRequirementHash: "0x0000000000000000000000000000000000000000000000000000000000000000" })).toBe(
      requirement.paymentRequirementHash
    );

    const requirementInput = {
      scheme: requirement.scheme,
      network: requirement.network,
      maxAmountRequired: requirement.maxAmountRequired,
      resource: requirement.resource,
      description: requirement.description,
      mimeType: requirement.mimeType,
      payTo: requirement.payTo,
      asset: requirement.asset,
      maxTimeoutSeconds: requirement.maxTimeoutSeconds
    };
    const changedAmount = makeResourceBoundRequirement({ ...requirementInput, maxAmountRequired: "1001" });
    const changedResource = makeResourceBoundRequirement({ ...requirementInput, resource: "GET http://127.0.0.1:4020/other" });

    expect(changedAmount.paymentRequirementHash).not.toBe(requirement.paymentRequirementHash);
    expect(changedResource.paymentRequirementHash).not.toBe(requirement.paymentRequirementHash);
    expect(() => makeResourceBoundRequirement({ ...requirement, resourceHash: "0x0000000000000000000000000000000000000000000000000000000000000000" })).toThrow(
      "resourceHash does not match resource"
    );
    expect(() => makeResourceBoundRequirement({ ...requirement, paymentRequirementHash: "0x0000000000000000000000000000000000000000000000000000000000000000" })).toThrow(
      "paymentRequirementHash does not match payment requirement"
    );
  });

  it("normalizes supplied hash casing before returning a payment requirement", () => {
    const input = {
      scheme: "exact" as const,
      network: "eip155:31337" as const,
      maxAmountRequired: "1000",
      resource: "GET http://127.0.0.1:4020/premium",
      description: "Premium local demo data",
      mimeType: "application/json",
      payTo: "0x2222222222222222222222222222222222222222" as const,
      asset: "0x3333333333333333333333333333333333333333" as const,
      maxTimeoutSeconds: 60
    };
    const canonical = makeResourceBoundRequirement(input);
    const suppliedUppercaseHashes = makeResourceBoundRequirement({
      ...input,
      resourceHash: `0x${canonical.resourceHash.slice(2).toUpperCase()}`,
      paymentRequirementHash: `0x${canonical.paymentRequirementHash.slice(2).toUpperCase()}`
    });

    expect(suppliedUppercaseHashes.resourceHash).toBe(canonical.resourceHash);
    expect(suppliedUppercaseHashes.paymentRequirementHash).toBe(canonical.paymentRequirementHash);
    expect(hashPaymentRequirement({ ...canonical, resourceHash: `0x${canonical.resourceHash.slice(2).toUpperCase()}` })).toBe(
      canonical.paymentRequirementHash
    );
  });

  it("converts numeric string fields to bigint typed-data values", () => {
    const requirement = makeResourceBoundRequirement({
      scheme: "exact",
      network: "eip155:31337",
      maxAmountRequired: "1000",
      resource: "GET http://127.0.0.1:4020/premium",
      description: "Premium local demo data",
      mimeType: "application/json",
      payTo: "0x2222222222222222222222222222222222222222",
      asset: "0x3333333333333333333333333333333333333333",
      maxTimeoutSeconds: 60
    });
    const authorization: LocalPaymentAuthorization = {
      from: "0x1111111111111111111111111111111111111111",
      to: requirement.payTo,
      asset: requirement.asset,
      amount: requirement.maxAmountRequired,
      resource: requirement.resource,
      resourceHash: requirement.resourceHash,
      paymentRequirementHash: requirement.paymentRequirementHash,
      nonce: "0x0000000000000000000000000000000000000000000000000000000000000042",
      validAfter: "10",
      validBefore: "70",
      chainId: "31337"
    };

    const typed = toTypedDataMessage(authorization);
    expect(typed.amount).toBe(1000n);
    expect(typed.resourceHash).toBe(requirement.resourceHash);
    expect(typed.paymentRequirementHash).toBe(hashPaymentRequirement(requirement));
    expect(typed.validAfter).toBe(10n);
    expect(typed.validBefore).toBe(70n);
    expect(typed.chainId).toBe(31337n);
  });
});
