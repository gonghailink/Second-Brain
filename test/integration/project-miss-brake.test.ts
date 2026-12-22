/**
 * Unknown-project miss brake (registry: docs/firewall-registry/README.md).
 *
 * The project-filtered reads (/list, /recall, /digest, /graph, /brief
 * and the MCP twins) resolve ?project= against the registry BEFORE
 * their expensive-read brake — parameter validation first, so bad
 * input burns no allowance. But an unknown slug is not free
 * validation: resolution pays the identity read plus getProject and
 * the known-slugs lookup, then 404s ahead of every brake, so looping
 * a nonexistent project (rotating faces) burned D1 reads unbraked.
 * A per-identity miss brake peeks inside resolution and counts only
 * unknown-project 404s; known projects and grammar errors (no D1
 * paid) burn nothing.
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

describe("unknown-project miss brake (30/min per identity)", () => {
  it("rotating unknown-project reads get 429; other identity unaffected", async () => {
    sq = makeSqliteD1();
    resetDatabaseInit();
    await initializeDatabase({ DB: dbOf(sq) } as unknown as Env);
    setDbReady(true);
    const env = makeTestEnv(dbOf(sq) as any, { OAUTH_KV: makeMemoryKV() });
    await ensureTenantBootstrap(env);
    const bob = await createMember(env, { name: "Bob" });

    const faces = ["/list?project=", "/brief?project=", "/graph?project=", "/recall?query=x&project="];
    let deny: Response | undefined;
    let misses = 0;
    for (let i = 0; i < 40; i++) {
      const res = await worker.fetch(get(`${faces[i % faces.length]}nope-${i}`), env, ctx);
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(404);
      misses++;
    }
    expect(deny, "unknown-project loop never braked").toBeDefined();
    expect(misses).toBeLessThanOrEqual(30);
    expect(deny!.headers.get("Cache-Control")).toBe("private, no-store");
    expect(deny!.headers.get("Access-Control-Allow-Origin")).toBeNull();

    const other = await worker.fetch(get("/list?project=nope-x", bob.token), env, ctx);
    expect(other.status).toBe(404);
  });
});
