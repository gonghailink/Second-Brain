/**
 * Registry-write brake (registry: docs/firewall-registry/README.md).
 *
 * Entry, lifecycle, mutation and review-action writes were braked,
 * but the registry write faces were left: POST/PATCH/DELETE
 * /projects, POST /push/subscribe, POST /push/unsubscribe,
 * PATCH /config and DELETE /config/:key. Each writes D1 rows
 * (project row plus audit event, subscription upsert/delete) or
 * KV state (push origin on every subscribe, the config override
 * blob on every patch/reset) — D1 writes against the 100k/day
 * free allowance and KV writes against the 1,000/day allowance.
 * One member token looping fresh project slugs or fresh push
 * endpoints burns both at reconnect rate. They share the
 * entry-write bucket (120/min per identity) so rotating faces
 * cannot multiply it.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import worker from "../../src/index";
import { makeSqliteD1, type SqliteD1 } from "../helpers/sqlite-d1";
import { makeTestEnv, makeMemoryKV } from "../helpers/make-env";
import { resetDatabaseInit, initializeDatabase } from "../../src/db/init";
import { ensureTenantBootstrap } from "../../src/lib/tenancy";
import type { Env } from "../../src/env";

const ctx = { waitUntil: (_: Promise<any>) => {} } as ExecutionContext;
const ADMIN = "test-token";

let sqlite: SqliteD1;
let env: Env;

function req(method: string, path: string, token: string | null, body?: unknown): Promise<Response> {
  return worker.fetch(
    new Request(`http://localhost${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }),
    env,
    ctx,
  );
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

afterEach(() => {
  sqlite?.close();
});

describe("registry-write brake", () => {
  it("brakes a project-create loop on the shared entry-write bucket, sibling faces share it: 429 private no-store no CORS, unauthenticated/bad burns nothing", async () => {
    for (let i = 0; i < 10; i++) {
      expect((await req("POST", "/projects", null, { name: `probe ${i}` })).status).toBe(401);
    }
    for (let i = 0; i < 10; i++) {
      expect((await req("POST", "/projects", ADMIN, { name: "probe", workspace: "bogus" })).status).toBe(400);
      expect((await req("POST", "/push/subscribe", ADMIN, { subscription: { endpoint: "https://x" } })).status).toBe(400);
    }

    let deny: Response | undefined;
    let ok = 0;
    for (let i = 0; i < 140; i++) {
      const r = await req("POST", "/projects", ADMIN, { id: `brake-probe-${i}`, name: `brake probe ${i}` });
      if (r.status === 429) { deny = r; break; }
      expect(r.status).toBe(201);
      ok++;
    }
    expect(deny).toBeDefined();
    expect(ok).toBeLessThanOrEqual(120);
    expect(deny!.headers.get("cache-control")).toContain("private");
    expect(deny!.headers.get("cache-control")).toContain("no-store");
    expect(deny!.headers.get("retry-after")).toBe("60");
    expect(deny!.headers.get("access-control-allow-origin")).toBeNull();

    // Same bucket: every sibling registry-write face is denied too,
    // rotating faces does not multiply the allowance.
    expect((await req("PATCH", "/projects/brake-probe-0", ADMIN, { name: "renamed" })).status).toBe(429);
    expect((await req("DELETE", "/projects/brake-probe-0", ADMIN)).status).toBe(429);
    expect((await req("POST", "/push/subscribe", ADMIN, {
      subscription: { endpoint: "https://push.example.com/brake", keys: { p256dh: "p", auth: "a" } },
    })).status).toBe(429);
    expect((await req("POST", "/push/unsubscribe", ADMIN, { endpoint: "https://push.example.com/brake" })).status).toBe(429);
    expect((await req("PATCH", "/config", ADMIN, { RECALL_LOG: "on" })).status).toBe(429);
    expect((await req("DELETE", "/config/TEAM_MODE", ADMIN)).status).toBe(429);
  }, 120_000);
});
