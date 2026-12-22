/**
 * MCP external-token face firewall (registry: docs/firewall-registry/README.md).
 *
 * resolveExternalToken accepts the deployment-wide AUTH_TOKEN or any member
 * token as a static bearer on /mcp. Every other password face (cockpit
 * login, OAuth authorize, AUTH_TOKEN-only revoke/migration) carries a
 * per-IP failure brake; this face had none and compared AUTH_TOKEN with
 * === — unlimited online guessing, each miss burning a D1 identity lookup.
 */
import { describe, it, expect } from "vitest";
import { resolveExternalToken } from "../../src/index";
import {
  MCP_TOKEN_FAILURE_LIMIT_PER_MINUTE,
  MCP_TOKEN_MAX_CHARS,
} from "../../src/lib/oauth-firewall";
import { makeTestEnv, makeTestDb } from "../helpers/make-env";
import type { Env } from "../../src/env";

function reqFrom(ip: string): Request {
  return new Request("http://localhost/mcp", {
    headers: { "cf-connecting-ip": ip },
  });
}

describe("MCP external-token failure brake", () => {
  it("bounds guessing: after the failure limit even the correct token waits, other IPs unaffected", async () => {
    const env: Env = makeTestEnv(makeTestDb());
    const attacker = reqFrom("203.0.113.10");
    for (let i = 0; i < MCP_TOKEN_FAILURE_LIMIT_PER_MINUTE; i++) {
      expect(
        await resolveExternalToken({ token: `guess-${i}`, request: attacker, env }),
      ).toBeNull();
    }
    // Correct token from the spent IP is refused until the window passes —
    // otherwise guessing is never actually bounded.
    expect(
      await resolveExternalToken({ token: env.AUTH_TOKEN, request: attacker, env }),
    ).toBeNull();
    // A different IP still resolves normally.
    expect(
      await resolveExternalToken({ token: env.AUTH_TOKEN, request: reqFrom("203.0.113.11"), env }),
    ).toEqual({ props: { userId: "owner", via: "token" } });
  });

  it("successes never count: repeated correct tokens from one IP keep resolving", async () => {
    const env: Env = makeTestEnv(makeTestDb());
    const legit = reqFrom("203.0.113.12");
    for (let i = 0; i < MCP_TOKEN_FAILURE_LIMIT_PER_MINUTE + 5; i++) {
      expect(
        await resolveExternalToken({ token: env.AUTH_TOKEN, request: legit, env }),
      ).toEqual({ props: { userId: "owner", via: "token" } });
    }
  });

  it("rejects an oversize token without resolving it", async () => {
    const env: Env = makeTestEnv(makeTestDb());
    const oversize = "x".repeat(MCP_TOKEN_MAX_CHARS + 1);
    expect(
      await resolveExternalToken({ token: oversize, request: reqFrom("203.0.113.13"), env }),
    ).toBeNull();
  });
});
