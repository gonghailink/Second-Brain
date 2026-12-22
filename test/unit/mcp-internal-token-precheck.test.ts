/**
 * MCP internal-format token precheck (registry: docs/firewall-registry/README.md).
 *
 * The OAuth provider treats any three-part bearer as possibly its own
 * internal grant token and pays an OAUTH_KV get (`token:user:grant:id`)
 * before resolveExternalToken ever peeks the MCP failure brake. So a
 * loop of invented three-part tokens burns one KV read per call even
 * after the failure brake is spent — the brake bounds the D1 identity
 * lookup behind it, never the KV read in front of it.
 */
import { describe, it, expect } from "vitest";
import {
  mcpTokenFailurePrecheck,
  recordMcpTokenFailure,
  MCP_TOKEN_FAILURE_LIMIT_PER_MINUTE,
} from "../../src/lib/oauth-firewall";
import { MembershipRateLimiter } from "../../src/lib/membership-firewall";

function reqFrom(ip: string, path: string, authorization?: string): Request {
  return new Request(`http://localhost${path}`, {
    headers: {
      "cf-connecting-ip": ip,
      ...(authorization ? { authorization } : {}),
    },
  });
}

describe("MCP internal-format token failure precheck", () => {
  it("refuses a three-part bearer before the provider KV lookup once failures are spent", async () => {
    const limiter = new MembershipRateLimiter(MCP_TOKEN_FAILURE_LIMIT_PER_MINUTE);
    const ip = "203.0.113.20";
    for (let i = 0; i < MCP_TOKEN_FAILURE_LIMIT_PER_MINUTE; i++) {
      recordMcpTokenFailure(reqFrom(ip, "/mcp"), limiter);
    }
    const denied = mcpTokenFailurePrecheck(
      reqFrom(ip, "/mcp", "Bearer invented:user:grant"),
      "/mcp",
      limiter,
    );
    expect(denied).not.toBeNull();
    expect(denied!.status).toBe(401);
    expect(denied!.headers.get("cache-control")).toBe("private, no-store");
    expect(denied!.headers.get("access-control-allow-origin")).toBeNull();
    await expect(denied!.json()).resolves.toEqual({ ok: false, error: "invalid_token" });
    // Suffix paths dispatch to the same MCP handler (provider prefix match).
    expect(
      mcpTokenFailurePrecheck(reqFrom(ip, "/mcp/anything", "Bearer a:b:c"), "/mcp/anything", limiter),
    ).not.toBeNull();
  });

  it("leaves unspent IPs, static tokens, missing bearers and non-MCP paths to the provider", () => {
    const limiter = new MembershipRateLimiter(MCP_TOKEN_FAILURE_LIMIT_PER_MINUTE);
    const ip = "203.0.113.21";
    // Unspent: internal-format bearer proceeds (provider KV lookup decides).
    expect(mcpTokenFailurePrecheck(reqFrom(ip, "/mcp", "Bearer a:b:c"), "/mcp", limiter)).toBeNull();
    for (let i = 0; i < MCP_TOKEN_FAILURE_LIMIT_PER_MINUTE; i++) {
      recordMcpTokenFailure(reqFrom(ip, "/mcp"), limiter);
    }
    // Static (non-three-part) tokens pay no provider KV read; the existing
    // resolveExternalToken peek already bounds them.
    expect(mcpTokenFailurePrecheck(reqFrom(ip, "/mcp", "Bearer static-token"), "/mcp", limiter)).toBeNull();
    // No bearer: provider answers with its discovery challenge.
    expect(mcpTokenFailurePrecheck(reqFrom(ip, "/mcp"), "/mcp", limiter)).toBeNull();
    // Non-MCP paths are not this face.
    expect(mcpTokenFailurePrecheck(reqFrom(ip, "/list", "Bearer a:b:c"), "/list", limiter)).toBeNull();
    // A different IP is unaffected.
    expect(
      mcpTokenFailurePrecheck(reqFrom("203.0.113.22", "/mcp", "Bearer a:b:c"), "/mcp", limiter),
    ).toBeNull();
  });
});
