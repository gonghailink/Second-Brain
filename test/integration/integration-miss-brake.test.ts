/**
 * Integration not-connected miss brake (registry: docs/firewall-registry/README.md).
 *
 * sync/layer/move/disconnect check the integration-batch brake only
 * after loadIntegration finds a record (layer only on an actual
 * change), so looping any of them against a provider that is not
 * connected burns a requireAdmin D1 identity read plus a KV record
 * read per call, unbraked. A per-IP miss brake peeks before auth and
 * counts only authenticated not-connected 404s.
 */
import { describe, it, expect, afterEach } from "vitest";
import worker from "../../src/index";
import { makeSqliteD1, type SqliteD1 } from "../helpers/sqlite-d1";
import { makeTestEnv, makeMemoryKV } from "../helpers/make-env";
import { initializeDatabase, resetDatabaseInit } from "../../src/db/init";
import { setDbReady } from "../../src/runtime/state";
import { ensureTenantBootstrap } from "../../src/lib/tenancy";
import { createMember } from "../../src/lib/team-admin";
import type { Env } from "../../src/env";

const ctx = { waitUntil: (_: Promise<unknown>) => {} } as any;

let sq: SqliteD1 | null = null;
afterEach(() => { sq?.close(); sq = null; setDbReady(false); });

function dbOf(s: SqliteD1) {
  return { prepare: (sql: string) => s.db.prepare(sql), exec: (sql: string) => s.db.exec(sql), batch: (stmts: any[]) => s.db.batch(stmts) };
}

function post(path: string, ip: string, token: string | null = "test-token", body: unknown = { workspace: "personal" }) {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "cf-connecting-ip": ip,
  };
  if (token !== null) headers["Authorization"] = `Bearer ${token}`;
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

describe("integration not-connected miss brake (30/min per IP)", () => {
  it("unauthenticated burns nothing; looping sync/layer 404s gets 429; other IP unaffected", async () => {
    sq = makeSqliteD1();
    resetDatabaseInit();
    await initializeDatabase({ DB: dbOf(sq) } as unknown as Env);
    setDbReady(true);
    const env = makeTestEnv(dbOf(sq) as any, { OAUTH_KV: makeMemoryKV() });
    await ensureTenantBootstrap(env);

    for (let i = 0; i < 40; i++) {
      const res = await worker.fetch(post("/integrations/notion/sync", "203.0.113.9", null), env, ctx);
      expect(res.status).toBe(401);
    }

    let deny: Response | undefined;
    let misses = 0;
    for (let i = 0; i < 40; i++) {
      const action = i % 2 === 0 ? "sync" : "layer";
      const res = await worker.fetch(post(`/integrations/notion/${action}`, "203.0.113.9"), env, ctx);
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(404);
      misses++;
    }
    expect(deny, "not-connected loop never braked").toBeDefined();
    expect(misses).toBeLessThanOrEqual(30);
    expect(deny!.headers.get("Cache-Control")).toBe("private, no-store");
    expect(deny!.headers.get("Retry-After")).toBe("60");
    expect(deny!.headers.get("Access-Control-Allow-Origin")).toBeNull();

    const other = await worker.fetch(post("/integrations/notion/sync", "203.0.113.10"), env, ctx);
    expect(other.status).toBe(404);
  });

  it("unknown-provider loop (rotating names, incl. connect) also counts as a miss", async () => {
    sq = makeSqliteD1();
    resetDatabaseInit();
    await initializeDatabase({ DB: dbOf(sq) } as unknown as Env);
    setDbReady(true);
    const env = makeTestEnv(dbOf(sq) as any, { OAUTH_KV: makeMemoryKV() });
    await ensureTenantBootstrap(env);

    // Unauthenticated unknown-provider probes burn no allowance.
    for (let i = 0; i < 40; i++) {
      const res = await worker.fetch(post(`/integrations/nope-${i}/connect`, "203.0.113.11", null), env, ctx);
      expect(res.status).toBe(401);
    }

    let deny: Response | undefined;
    let misses = 0;
    for (let i = 0; i < 40; i++) {
      const action = i % 2 === 0 ? "connect" : "sync";
      const res = await worker.fetch(post(`/integrations/nope-${i}/${action}`, "203.0.113.11"), env, ctx);
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(404);
      misses++;
    }
    expect(deny, "unknown-provider loop never braked").toBeDefined();
    expect(misses).toBeLessThanOrEqual(30);
    expect(deny!.headers.get("Cache-Control")).toBe("private, no-store");
    expect(deny!.headers.get("Retry-After")).toBe("60");
    expect(deny!.headers.get("Access-Control-Allow-Origin")).toBeNull();

    const other = await worker.fetch(post("/integrations/nope-0/connect", "203.0.113.12"), env, ctx);
    expect(other.status).toBe(404);
  });

  it("sync against a disconnecting record (409) also counts as a miss", async () => {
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
      disconnecting: { purged: 0, skipped: 0 },
      createdAt: 1_700_000_000_000,
      updatedAt: 1_700_000_000_000,
    }));

    let deny: Response | undefined;
    let misses = 0;
    for (let i = 0; i < 40; i++) {
      const res = await worker.fetch(post("/integrations/notion/sync", "203.0.113.13"), env, ctx);
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(409);
      misses++;
    }
    expect(deny, "disconnecting sync loop never braked").toBeDefined();
    expect(misses).toBeLessThanOrEqual(30);
    expect(deny!.headers.get("Cache-Control")).toBe("private, no-store");
    expect(deny!.headers.get("Retry-After")).toBe("60");
    expect(deny!.headers.get("Access-Control-Allow-Origin")).toBeNull();

    const other = await worker.fetch(post("/integrations/notion/sync", "203.0.113.14"), env, ctx);
    expect(other.status).toBe(409);
  });

  it("move no-work refusals (non-owner 403, expectedTarget mismatch 409) also count as misses", async () => {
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
    const admin = await createMember(env, { name: "Admin Two", role: "admin" });

    // Non-owner admin: 403 ahead of the batch brake, identity +
    // bootstrap reads per call.
    let deny: Response | undefined;
    let misses = 0;
    for (let i = 0; i < 40; i++) {
      const res = await worker.fetch(post("/integrations/notion/move", "203.0.113.15", admin.token, {}), env, ctx);
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(403);
      misses++;
    }
    expect(deny, "non-owner move loop never braked").toBeDefined();
    expect(misses).toBeLessThanOrEqual(30);
    expect(deny!.headers.get("Cache-Control")).toBe("private, no-store");
    expect(deny!.headers.get("Retry-After")).toBe("60");
    expect(deny!.headers.get("Access-Control-Allow-Origin")).toBeNull();

    const other = await worker.fetch(post("/integrations/notion/move", "203.0.113.16", admin.token, {}), env, ctx);
    expect(other.status).toBe(403);

    // Owner with a stale expectedTarget: 409 ahead of the batch
    // brake, identity + bootstrap + KV record reads per call.
    deny = undefined;
    misses = 0;
    for (let i = 0; i < 40; i++) {
      const res = await worker.fetch(post("/integrations/notion/move", "203.0.113.17", "test-token", { expectedTarget: "company" }), env, ctx);
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(409);
      misses++;
    }
    expect(deny, "expectedTarget mismatch loop never braked").toBeDefined();
    expect(misses).toBeLessThanOrEqual(30);
    expect(deny!.headers.get("Cache-Control")).toBe("private, no-store");
    expect(deny!.headers.get("Retry-After")).toBe("60");
    expect(deny!.headers.get("Access-Control-Allow-Origin")).toBeNull();

    const other2 = await worker.fetch(post("/integrations/notion/move", "203.0.113.18", "test-token", { expectedTarget: "company" }), env, ctx);
    expect(other2.status).toBe(409);
  });

  it("disconnect purge no-work answers (repeat-cursor 202, bad-cursor 400) also count as misses", async () => {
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
      disconnecting: { purged: 5, skipped: 1, fromCursor: "k1", nextCursor: "k2" },
      createdAt: 1_700_000_000_000,
      updatedAt: 1_700_000_000_000,
    }));

    // Idempotent repeat-cursor replay: 202 ahead of the batch brake,
    // identity + KV record reads per call. One honest retry is far
    // under 30/min; a loop is not.
    let deny: Response | undefined;
    let misses = 0;
    for (let i = 0; i < 40; i++) {
      const res = await worker.fetch(post("/integrations/notion/disconnect", "203.0.113.19", "test-token", { purge: true, cursor: "k1" }), env, ctx);
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(202);
      misses++;
    }
    expect(deny, "repeat-cursor replay loop never braked").toBeDefined();
    expect(misses).toBeLessThanOrEqual(30);
    expect(deny!.headers.get("Cache-Control")).toBe("private, no-store");
    expect(deny!.headers.get("Retry-After")).toBe("60");
    expect(deny!.headers.get("Access-Control-Allow-Origin")).toBeNull();

    const other = await worker.fetch(post("/integrations/notion/disconnect", "203.0.113.20", "test-token", { purge: true, cursor: "k1" }), env, ctx);
    expect(other.status).toBe(202);

    // Bad-cursor 400: same reads, same loop.
    deny = undefined;
    misses = 0;
    for (let i = 0; i < 40; i++) {
      const res = await worker.fetch(post("/integrations/notion/disconnect", "203.0.113.21", "test-token", { purge: true, cursor: 42 }), env, ctx);
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(400);
      misses++;
    }
    expect(deny, "bad-cursor loop never braked").toBeDefined();
    expect(misses).toBeLessThanOrEqual(30);
    expect(deny!.headers.get("Cache-Control")).toBe("private, no-store");
    expect(deny!.headers.get("Retry-After")).toBe("60");
    expect(deny!.headers.get("Access-Control-Allow-Origin")).toBeNull();

    const other2 = await worker.fetch(post("/integrations/notion/disconnect", "203.0.113.22", "test-token", { purge: true, cursor: 42 }), env, ctx);
    expect(other2.status).toBe(400);
  });

  it("layer no-op 200 and connect/layer bad-body 400 also count as misses", async () => {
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

    const rawPost = (path: string, ip: string, body: string) => new Request(`http://localhost${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "cf-connecting-ip": ip, Authorization: "Bearer test-token" },
      body,
    });

    // Same-value layer no-op: 200 ahead of the batch brake, identity
    // + KV record reads per call, writes nothing.
    let deny: Response | undefined;
    let misses = 0;
    for (let i = 0; i < 40; i++) {
      const res = await worker.fetch(post("/integrations/notion/layer", "203.0.113.23", "test-token", { workspace: "personal" }), env, ctx);
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(200);
      misses++;
    }
    expect(deny, "layer no-op loop never braked").toBeDefined();
    expect(misses).toBeLessThanOrEqual(30);
    expect(deny!.headers.get("Cache-Control")).toBe("private, no-store");
    expect(deny!.headers.get("Retry-After")).toBe("60");
    expect(deny!.headers.get("Access-Control-Allow-Origin")).toBeNull();

    const other = await worker.fetch(post("/integrations/notion/layer", "203.0.113.24", "test-token", { workspace: "personal" }), env, ctx);
    expect(other.status).toBe(200);

    // Bad-body 400s: connect missing token / invalid JSON and layer
    // invalid JSON all answer after the identity read, ahead of
    // every brake.
    deny = undefined;
    misses = 0;
    for (let i = 0; i < 40; i++) {
      const req = i % 3 === 0
        ? post("/integrations/notion/connect", "203.0.113.25", "test-token", {})
        : i % 3 === 1
          ? rawPost("/integrations/notion/connect", "203.0.113.25", "{not json")
          : rawPost("/integrations/notion/layer", "203.0.113.25", "{not json");
      const res = await worker.fetch(req, env, ctx);
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(400);
      misses++;
    }
    expect(deny, "bad-body loop never braked").toBeDefined();
    expect(misses).toBeLessThanOrEqual(30);
    expect(deny!.headers.get("Cache-Control")).toBe("private, no-store");
    expect(deny!.headers.get("Retry-After")).toBe("60");
    expect(deny!.headers.get("Access-Control-Allow-Origin")).toBeNull();

    const other2 = await worker.fetch(post("/integrations/notion/connect", "203.0.113.26", "test-token", {}), env, ctx);
    expect(other2.status).toBe(400);
  });
});
