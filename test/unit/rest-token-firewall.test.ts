/**
 * REST identity face firewall (registry: docs/firewall-registry/README.md).
 *
 * requireIdentity guards every REST route (entries/capture/recall/admin/…)
 * and accepts the deployment-wide AUTH_TOKEN or any member token. Every
 * other password face (cockpit login, OAuth authorize, AUTH_TOKEN-only
 * revoke/migration, MCP static bearer) carries a per-IP failure brake;
 * this face had none — unlimited online guessing, each miss burning a D1
 * identity lookup plus a failure-classification read, with no token
 * length bound. Its 401 also rode the shared json() CORS wildcard, so
 * any origin could read the refusal oracle.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeSqliteD1, type SqliteD1 } from "../helpers/sqlite-d1";
import { makeTestEnv, makeMemoryKV } from "../helpers/make-env";
import { resetDatabaseInit, initializeDatabase } from "../../src/db/init";
import { ensureTenantBootstrap } from "../../src/lib/tenancy";
import { requireIdentity, type Identity } from "../../src/lib/identity";
import {
  REST_TOKEN_FAILURE_LIMIT_PER_MINUTE,
  REST_TOKEN_MAX_CHARS,
} from "../../src/lib/oauth-firewall";
import type { Env } from "../../src/env";

const OWNER = "test-token";

let sqlite: SqliteD1;
let env: Env;

function reqFrom(ip: string, token: string | null): Request {
  const headers: Record<string, string> = { "cf-connecting-ip": ip };
  if (token !== null) headers["Authorization"] = `Bearer ${token}`;
  return new Request("http://localhost/list", { headers });
}

beforeEach(async () => {
  resetDatabaseInit();
  sqlite = makeSqliteD1();
  env = makeTestEnv(undefined, {
    DB: sqlite.db as unknown as Env["DB"],
    OAUTH_KV: makeMemoryKV(),
  });
  await initializeDatabase(env);
  await ensureTenantBootstrap(env);
});

afterEach(() => sqlite?.close());

describe("REST identity failure brake", () => {
  it("bounds guessing: after the failure limit even the correct token waits, other IPs unaffected", async () => {
    const attackerIp = "203.0.113.20";
    for (let i = 0; i < REST_TOKEN_FAILURE_LIMIT_PER_MINUTE; i++) {
      const res = await requireIdentity(reqFrom(attackerIp, `guess-${i}`), env);
      expect(res).toBeInstanceOf(Response);
      expect((res as Response).status).toBe(401);
    }
    // Correct token from the spent IP is refused until the window passes —
    // otherwise guessing is never actually bounded.
    const blocked = await requireIdentity(reqFrom(attackerIp, OWNER), env);
    expect(blocked).toBeInstanceOf(Response);
    expect((blocked as Response).status).toBe(429);
    expect((blocked as Response).headers.get("Retry-After")).toBe("60");
    // A different IP still resolves normally.
    const ok = await requireIdentity(reqFrom("203.0.113.21", OWNER), env);
    expect(ok).not.toBeInstanceOf(Response);
    expect((ok as Identity).role).toBe("admin");
  });

  it("successes never count: repeated correct tokens from one IP keep resolving", async () => {
    const legitIp = "203.0.113.22";
    for (let i = 0; i < REST_TOKEN_FAILURE_LIMIT_PER_MINUTE + 5; i++) {
      const res = await requireIdentity(reqFrom(legitIp, OWNER), env);
      expect(res).not.toBeInstanceOf(Response);
    }
  });

  it("missing-token requests do not count against the brake", async () => {
    const ip = "203.0.113.23";
    for (let i = 0; i < REST_TOKEN_FAILURE_LIMIT_PER_MINUTE + 5; i++) {
      const res = await requireIdentity(reqFrom(ip, null), env);
      expect(res).toBeInstanceOf(Response);
      expect((res as Response).status).toBe(401);
    }
    const ok = await requireIdentity(reqFrom(ip, OWNER), env);
    expect(ok).not.toBeInstanceOf(Response);
  });

  it("rejects an oversize token and counts it as a failure", async () => {
    const ip = "203.0.113.24";
    const oversize = "x".repeat(REST_TOKEN_MAX_CHARS + 1);
    for (let i = 0; i < REST_TOKEN_FAILURE_LIMIT_PER_MINUTE; i++) {
      const res = await requireIdentity(reqFrom(ip, oversize), env);
      expect(res).toBeInstanceOf(Response);
      expect((res as Response).status).toBe(401);
    }
    const blocked = await requireIdentity(reqFrom(ip, OWNER), env);
    expect(blocked).toBeInstanceOf(Response);
    expect((blocked as Response).status).toBe(429);
  });

  it("refusals are private no-store without the CORS wildcard, 401 shape unchanged", async () => {
    const res = await requireIdentity(reqFrom("203.0.113.25", "not-a-real-token"), env);
    expect(res).toBeInstanceOf(Response);
    const refusal = res as Response;
    expect(refusal.status).toBe(401);
    expect(refusal.headers.get("Cache-Control")).toBe("private, no-store");
    expect(refusal.headers.get("Access-Control-Allow-Origin")).toBeNull();
    const body = (await refusal.json()) as any;
    expect(body).toEqual({ ok: false, error: "Unauthorized", code: "invalid_token" });
  });
});
