/**
 * Integration status/layer brake (registry: docs/firewall-registry/README.md).
 *
 * The integration batch actions (connect/sync/move/purge) were braked,
 * but two faces were left: GET /integrations reads one KV record per
 * provider and resolves connector names through the roster join
 * (users×memberships for the caller's teams) on every call, open to
 * every member; and POST /integrations/:provider/layer rewrites the
 * KV record and writes an audit row on every actual change, so an
 * admin token alternating personal/company burns KV writes (free
 * 1,000/day) and D1 audit writes at reconnect rate. The status face
 * gets its own 60/min bucket; an actual layer change rides the
 * integration-batch bucket, a same-value no-op burns nothing.
 */
import { describe, it, expect, afterEach } from "vitest";
import worker from "../../src/index";
import { makeSqliteD1, type SqliteD1 } from "../helpers/sqlite-d1";
import { makeTestEnv, makeMemoryKV } from "../helpers/make-env";
import { req } from "../helpers/make-request";
import { initializeDatabase, resetDatabaseInit } from "../../src/db/init";
import { setDbReady } from "../../src/runtime/state";
import { ensureTenantBootstrap } from "../../src/lib/tenancy";
import type { Env } from "../../src/env";

const ctx = { waitUntil: (_: Promise<unknown>) => {} } as any;

let sq: SqliteD1 | null = null;
afterEach(() => { sq?.close(); sq = null; setDbReady(false); });

function dbOf(s: SqliteD1) {
  return { prepare: (sql: string) => s.db.prepare(sql), exec: (sql: string) => s.db.exec(sql), batch: (stmts: any[]) => s.db.batch(stmts) };
}

describe("integration status/layer brake (GET /integrations 60/min, layer on batch bucket)", () => {
  it("unauthenticated burns nothing; looping status gets 429; layer no-op free, alternating changes braked", async () => {
    sq = makeSqliteD1();
    resetDatabaseInit();
    await initializeDatabase({ DB: dbOf(sq) } as unknown as Env);
    setDbReady(true);
    const env = makeTestEnv(dbOf(sq) as any, { OAUTH_KV: makeMemoryKV() });
    const roots = await ensureTenantBootstrap(env);
    await env.OAUTH_KV.put("integrations:notion", JSON.stringify({
      provider: "notion",
      authKind: "token",
      credentials: { token: "seeded" },
      config: { mirrorWorkspace: "personal", connectedByUserId: roots.ownerUserId },
      status: "connected",
      workspaceName: "Acme",
      lastSyncedAt: null,
      lastSyncError: null,
      itemMap: {},
      createdAt: 1_700_000_000_000,
      updatedAt: 1_700_000_000_000,
    }));

    for (let i = 0; i < 70; i++) {
      const res = await worker.fetch(
        new Request("http://localhost/integrations", { headers: { "cf-connecting-ip": `203.0.113.${i + 1}` } }),
        env, ctx,
      );
      expect(res.status).toBe(401);
    }

    let deny: Response | undefined;
    let ok = 0;
    for (let i = 0; i < 75; i++) {
      const res = await worker.fetch(req("GET", "/integrations"), env, ctx);
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(200);
      ok++;
    }
    expect(deny, "GET /integrations loop never braked").toBeDefined();
    expect(ok).toBeLessThanOrEqual(60);
    expect(deny!.headers.get("Cache-Control")).toBe("private, no-store");
    expect(deny!.headers.get("Retry-After")).toBe("60");
    expect(deny!.headers.get("Access-Control-Allow-Origin")).toBeNull();

    // Same-value layer calls are true no-ops: no KV write, no allowance.
    for (let i = 0; i < 15; i++) {
      const res = await worker.fetch(req("POST", "/integrations/notion/layer", { body: { workspace: "personal" } }), env, ctx);
      expect(res.status).toBe(200);
    }

    // Alternating actual changes ride the integration-batch bucket (10/min).
    let layerDeny: Response | undefined;
    let layerOk = 0;
    for (let i = 0; i < 15; i++) {
      const res = await worker.fetch(
        req("POST", "/integrations/notion/layer", { body: { workspace: i % 2 === 0 ? "company" : "personal" } }),
        env, ctx,
      );
      if (res.status === 429) { layerDeny = res; break; }
      expect(res.status).toBe(200);
      layerOk++;
    }
    expect(layerDeny, "alternating layer changes never braked").toBeDefined();
    expect(layerOk).toBeLessThanOrEqual(10);
    expect(layerDeny!.headers.get("Cache-Control")).toBe("private, no-store");
    expect(layerDeny!.headers.get("Retry-After")).toBe("60");
    expect(layerDeny!.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });
});
