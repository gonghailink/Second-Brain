/**
 * Migration brake (registry: docs/firewall-registry/README.md).
 *
 * The admin batch-AI faces (vectorize-pending and siblings, ~25 model
 * calls per request) were braked, but the AUTH_TOKEN migration faces
 * of the same shape were left: GET /migration/estimate full-scans
 * every entry computing LENGTH(content), POST /migration/reembed
 * re-embeds a 25-entry batch (embedding + Vectorize + D1/KV writes)
 * per call, and POST /migration/reset deletes the ledger KV so the
 * whole rebuild can be re-run. The failure brake on requireAuth only
 * counts failures — a runaway desktop-app loop or a leaked deployment
 * token looping reembed burns embedding quota and D1/KV writes at
 * reconnect rate, from as many IPs as it likes. They share one
 * bucket at 10/min (explicit manual migration actions like the admin
 * batch faces; a legitimate drain loop is latency-bound by its own
 * 25-entry batch) so rotating faces cannot multiply the allowance.
 * GET /migration/status has its own bucket (migration-status-brake.test.ts).
 */
import { describe, it, expect, beforeEach, vi } from "vitest";
import { createDefaultHandler } from "../../src/routes/index";
import { makeMemoryKV, makeTestDb, makeTestEnv } from "../helpers/make-env";
import type { Env } from "../../src/env";

const ctx = { waitUntil: () => {} } as unknown as ExecutionContext;
const TOKEN = "test-token";

describe("migration brake", () => {
  let env: Env;
  let handler: ReturnType<typeof createDefaultHandler>;

  beforeEach(() => {
    env = makeTestEnv(makeTestDb(), { OAUTH_KV: makeMemoryKV(), AUTH_TOKEN: TOKEN });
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

  it("brakes estimate/reembed/reset on one shared bucket; unauthenticated burns nothing; status own bucket not starved", async () => {
    // Unauthenticated calls are refused by requireAuth before the
    // brake and must not burn the allowance (distinct IPs so the
    // per-IP failure brake does not mask the result).
    for (let i = 0; i < 10; i++) {
      const res = await req("GET", "/migration/estimate", false, `203.0.113.${10 + i}`);
      expect(res.status).toBe(401);
    }

    // Loop the full-scan estimate: must brake within the allowance.
    let braked: Response | null = null;
    for (let i = 0; i < 15; i++) {
      const res = await req("GET", "/migration/estimate");
      if (res.status === 429) {
        braked = res;
        break;
      }
      expect(res.status).toBe(200);
    }
    expect(braked, "estimate loop never braked").not.toBeNull();
    expect(braked!.headers.get("Cache-Control")).toContain("private");
    expect(braked!.headers.get("Cache-Control")).toContain("no-store");
    expect(braked!.headers.get("Retry-After")).toBe("60");
    expect(braked!.headers.get("Access-Control-Allow-Origin")).toBeNull();

    // Sibling faces share the bucket: rotating cannot multiply it.
    expect((await req("POST", "/migration/reembed")).status).toBe(429);
    expect((await req("POST", "/migration/reset")).status).toBe(429);

    // The status read rides its own bucket: a drain loop cannot starve it.
    expect((await req("GET", "/migration/status")).status).toBe(200);
  });
});
