/**
 * Migration-status brake (registry: docs/firewall-registry/README.md).
 *
 * The three migration action faces (estimate/reembed/reset) share a
 * 10/min bucket, but GET /migration/status was left as a "cheap KV
 * read": every call reads the migration ledger KV plus the config
 * override KV (two KV reads), and requireAuth counts failures only,
 * so a runaway desktop-app loop or a leaked deployment token burns
 * KV reads at reconnect rate from as many IPs as it likes. It gets
 * its OWN 60/min bucket (the app polls it to resume/show progress,
 * so roomier than the action faces, and separate so a status loop
 * cannot starve a migration drain and a drain cannot starve the
 * progress read), keyed on the single deployment credential.
 */
import { describe, it, expect, beforeEach, vi } from "vitest";
import { createDefaultHandler } from "../../src/routes/index";
import { makeMemoryKV, makeTestDb, makeTestEnv } from "../helpers/make-env";
import type { Env } from "../../src/env";

const ctx = { waitUntil: () => {} } as unknown as ExecutionContext;
const TOKEN = "test-token";

describe("migration status brake", () => {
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

  it("brakes status on its own bucket; unauthenticated burns nothing; drain not starved", async () => {
    // Unauthenticated calls are refused by requireAuth before the
    // brake and must not burn the allowance (distinct IPs so the
    // per-IP failure brake does not mask the result).
    for (let i = 0; i < 70; i++) {
      const res = await req("GET", "/migration/status", false, `203.0.113.${10 + i}`);
      expect(res.status).toBe(401);
    }

    // Loop the status read: must brake within the allowance.
    let braked: Response | null = null;
    let okCount = 0;
    for (let i = 0; i < 75; i++) {
      const res = await req("GET", "/migration/status");
      if (res.status === 429) {
        braked = res;
        break;
      }
      expect(res.status).toBe(200);
      okCount++;
    }
    expect(braked, "status loop never braked").not.toBeNull();
    expect(okCount).toBeLessThanOrEqual(60);
    expect(braked!.headers.get("Cache-Control")).toContain("private");
    expect(braked!.headers.get("Cache-Control")).toContain("no-store");
    expect(braked!.headers.get("Retry-After")).toBe("60");
    expect(braked!.headers.get("Access-Control-Allow-Origin")).toBeNull();

    // Own bucket: the migration action faces are not starved by a
    // status loop (estimate still answers).
    expect((await req("GET", "/migration/estimate")).status).toBe(200);
  });
});
