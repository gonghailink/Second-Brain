/**
 * Unknown-actor miss brake (registry: docs/firewall-registry/README.md).
 *
 * The actor-filtered listings (GET /list and the MCP list_recent /
 * explore_memory tools) resolve ?actor= against the caller's roster
 * BEFORE the listing-scan brake — parameter validation first, so bad
 * input burns no allowance. But an unknown actor is not free
 * validation: resolution pays the identity read plus the roster join
 * (users × memberships), then 400s ahead of every brake, so looping
 * invented actor names burned D1 reads unbraked. A per-identity miss
 * brake peeks inside resolution and counts only unknown-actor
 * refusals; known actors and `me` (no roster read) burn nothing.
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

function get(path: string, token: string | null = "test-token") {
  const headers: Record<string, string> = {};
  if (token !== null) headers["Authorization"] = `Bearer ${token}`;
  return new Request(`http://localhost${path}`, { headers });
}

describe("unknown-actor miss brake (30/min per identity)", () => {
  it("looping unknown-actor listings get 429; other identity and `me` unaffected", async () => {
    sq = makeSqliteD1();
    resetDatabaseInit();
    await initializeDatabase({ DB: dbOf(sq) } as unknown as Env);
    setDbReady(true);
    const env = makeTestEnv(dbOf(sq) as any, { OAUTH_KV: makeMemoryKV() });
    await ensureTenantBootstrap(env);
    const bob = await createMember(env, { name: "Bob" });

    let deny: Response | undefined;
    let misses = 0;
    for (let i = 0; i < 40; i++) {
      const res = await worker.fetch(get(`/list?actor=nope-${i}`), env, ctx);
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(400);
      misses++;
    }
    expect(deny, "unknown-actor loop never braked").toBeDefined();
    expect(misses).toBeLessThanOrEqual(30);
    expect(deny!.headers.get("Cache-Control")).toBe("private, no-store");
    expect(deny!.headers.get("Retry-After")).toBe("60");
    expect(deny!.headers.get("Access-Control-Allow-Origin")).toBeNull();

    // Another identity's miss allowance is its own.
    const other = await worker.fetch(get("/list?actor=nope-x", bob.token), env, ctx);
    expect(other.status).toBe(400);

    // `me` pays no roster read, so the spent miss allowance never blocks it.
    const me = await worker.fetch(get("/list?actor=me"), env, ctx);
    expect(me.status).toBe(200);
  });
});
