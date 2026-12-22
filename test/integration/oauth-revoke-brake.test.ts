/**
 * OAuth revoke-all brake (registry: docs/firewall-registry/README.md).
 *
 * The AUTH_TOKEN migration faces were braked, but POST
 * /oauth/revoke-all — the other AUTH_TOKEN-only face — was left:
 * every call pages KV list() over both the grant: and token:
 * prefixes and deletes every key found. The requireAuth brake
 * counts failures only, so a runaway script or a leaked deployment
 * token looping revoke-all burns KV list/delete quota (the
 * 1,000/day free write allowance) at reconnect rate, from as many
 * IPs as it likes. It gets its own bucket at 10/min (an explicit,
 * rare security action like export; retries get ample room) rather
 * than sharing the migration bucket, so a migration drain loop can
 * never starve the disconnect-everything control after a leak.
 * Keyed on the single deployment credential, like migration.
 */
import { describe, it, expect, beforeEach, vi } from "vitest";
import { createDefaultHandler } from "../../src/routes/index";
import { makeMemoryKV, makeTestDb, makeTestEnv } from "../helpers/make-env";
import type { Env } from "../../src/env";

const ctx = { waitUntil: () => {} } as unknown as ExecutionContext;
const TOKEN = "test-token";

describe("oauth revoke-all brake", () => {
  let env: Env;
  let handler: ReturnType<typeof createDefaultHandler>;
  let listCalls: number;

  beforeEach(() => {
    const kv = makeMemoryKV();
    listCalls = 0;
    const countingKv = {
      ...kv,
      list: async (opts?: { prefix?: string }) => {
        listCalls++;
        return kv.list(opts as never);
      },
    } as unknown as KVNamespace;
    env = makeTestEnv(makeTestDb(), { OAUTH_KV: countingKv, AUTH_TOKEN: TOKEN });
    handler = createDefaultHandler();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  function req(method: string, path: string, auth = true, ip = "203.0.113.1") {
    return handler.fetch(
      new Request(`http://localhost${path}`, {
        method,
        headers: {
          "Content-Type": "application/json",
          "cf-connecting-ip": ip,
          ...(auth ? { Authorization: `Bearer ${TOKEN}` } : {}),
        },
      }),
      env,
      ctx,
    );
  }

  it("brakes revoke-all on its own bucket; unauthenticated burns nothing; migration not starved", async () => {
    // Unauthenticated calls are refused by requireAuth before the
    // brake and must not burn the allowance (distinct IPs so the
    // per-IP failure brake does not mask the result).
    for (let i = 0; i < 10; i++) {
      const res = await req("POST", "/oauth/revoke-all", false, `203.0.113.${10 + i}`);
      expect(res.status).toBe(401);
    }
    expect(listCalls).toBe(0);

    // Loop the revoke: must brake within the allowance, and the
    // braked call must not reach KV list at all.
    let braked: Response | null = null;
    let listsAtBrake = 0;
    for (let i = 0; i < 15; i++) {
      const before = listCalls;
      const res = await req("POST", "/oauth/revoke-all");
      if (res.status === 429) {
        braked = res;
        listsAtBrake = listCalls - before;
        break;
      }
      expect(res.status).toBe(200);
    }
    expect(braked, "revoke-all loop never braked").not.toBeNull();
    expect(listsAtBrake).toBe(0);
    expect(braked!.headers.get("Cache-Control")).toContain("private");
    expect(braked!.headers.get("Cache-Control")).toContain("no-store");
    expect(braked!.headers.get("Retry-After")).toBe("60");
    expect(braked!.headers.get("Access-Control-Allow-Origin")).toBeNull();

    // Own bucket: a revoke loop does not eat the migration
    // allowance, and (by construction) a migration drain cannot
    // starve this security control.
    expect((await req("GET", "/migration/estimate")).status).toBe(200);
  });
});
