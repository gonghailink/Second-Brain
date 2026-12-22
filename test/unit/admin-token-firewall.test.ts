/**
 * AUTH_TOKEN-only face firewall (registry: docs/firewall-registry/README.md).
 *
 * requireAuth guards the two legacy surfaces — POST /oauth/revoke-all
 * (disconnect every AI tool) and /migration/* (re-embed/reset) — with the
 * deployment-wide AUTH_TOKEN. The cockpit login and OAuth authorize
 * password faces both carry per-IP brakes; this face had none, so the
 * deployment password could be guessed online without limit.
 *
 * The brake counts failures only: migration reembed is a legitimate
 * loop-until-done caller and must never be throttled for succeeding.
 */
import { describe, it, expect } from "vitest";
import { requireAuth, ADMIN_TOKEN_FAILURE_LIMIT_PER_MINUTE } from "../../src/lib/http";
import type { Env } from "../../src/env";

const env = { AUTH_TOKEN: "test-token" } as Env;

function req(ip: string, token: string) {
  return new Request("http://localhost/oauth/revoke-all", {
    method: "POST",
    headers: { "cf-connecting-ip": ip, Authorization: `Bearer ${token}` },
  });
}

describe("requireAuth failure brake", () => {
  it("the failure after the limit is 429, and even the correct token waits out the window", () => {
    const ip = "203.0.113.41";
    for (let i = 0; i < ADMIN_TOKEN_FAILURE_LIMIT_PER_MINUTE; i++) {
      expect(requireAuth(req(ip, "wrong"), env)?.status).toBe(401);
    }
    const blocked = requireAuth(req(ip, "wrong"), env);
    expect(blocked?.status).toBe(429);
    // A correct guess inside the window must not succeed either — otherwise
    // the brake never actually bounds guessing.
    expect(requireAuth(req(ip, "test-token"), env)?.status).toBe(429);
  });

  it("brake is per IP: another IP still authenticates", () => {
    const ip = "203.0.113.42";
    for (let i = 0; i <= ADMIN_TOKEN_FAILURE_LIMIT_PER_MINUTE; i++) {
      requireAuth(req(ip, "wrong"), env);
    }
    expect(requireAuth(req("203.0.113.43", "test-token"), env)).toBeNull();
    expect(requireAuth(req("203.0.113.43", "wrong"), env)?.status).toBe(401);
  });

  it("successes never count: the migration loop is not throttled", () => {
    const ip = "203.0.113.44";
    for (let i = 0; i < ADMIN_TOKEN_FAILURE_LIMIT_PER_MINUTE * 3; i++) {
      expect(requireAuth(req(ip, "test-token"), env)).toBeNull();
    }
  });

  it("denials are private no-store with no CORS wildcard; 429 carries Retry-After", () => {
    const ip = "203.0.113.45";
    const denied = requireAuth(req(ip, "wrong"), env)!;
    expect(denied.headers.get("cache-control")).toBe("private, no-store");
    expect(denied.headers.get("access-control-allow-origin")).toBeNull();
    for (let i = 0; i < ADMIN_TOKEN_FAILURE_LIMIT_PER_MINUTE; i++) {
      requireAuth(req(ip, "wrong"), env);
    }
    const blocked = requireAuth(req(ip, "wrong"), env)!;
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBe("60");
    expect(blocked.headers.get("cache-control")).toBe("private, no-store");
    expect(blocked.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("an unset or empty AUTH_TOKEN never authorizes (no Bearer undefined)", () => {
    // Every other AUTH_TOKEN passthrough (REST identity, MCP static
    // bearer, OAuth authorize) guards on a non-empty binding before
    // comparing. This face interpolated the binding straight into the
    // expected header, so a deployment missing the secret expected the
    // literal "Bearer undefined" — guessable by anyone — on the two
    // surfaces that disconnect every AI tool and reset migration.
    const unset = {} as Env;
    expect(requireAuth(req("203.0.113.47", "undefined"), unset)?.status).toBe(401);
    const empty = { AUTH_TOKEN: "" } as Env;
    expect(requireAuth(req("203.0.113.48", ""), empty)?.status).toBe(401);
    expect(requireAuth(req("203.0.113.48", "undefined"), empty)?.status).toBe(401);
    // A configured token still authorizes.
    expect(requireAuth(req("203.0.113.49", "test-token"), env)).toBeNull();
  });

  it("401 keeps the invalid_token code shape clients already read", async () => {
    const res = requireAuth(req("203.0.113.46", "wrong"), env)!;
    expect(res.status).toBe(401);
    expect(((await res.json()) as { code: string }).code).toBe("invalid_token");
  });
});
