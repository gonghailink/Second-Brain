/**
 * Push trigger brake (registry: docs/firewall-registry/README.md).
 *
 * POST /push/test sends a real notification to every subscription the
 * caller can read (up to the 40-fetch per-request budget) with no lease
 * and no dedup; POST /push/run fires the hourly sender on demand and
 * writes/releases a KV lease per call. Both are admin-only, but neither
 * had a brake: one admin token or runaway live-test script looping
 * either spams notifications / external fetches and burns KV writes
 * (the 1,000/day free allowance) at reconnect rate. They share one
 * per-identity bucket so rotating faces cannot multiply it.
 */
import { describe, it, expect, afterEach } from "vitest";
import worker from "../../src/index";
import { makeSqliteD1, type SqliteD1 } from "../helpers/sqlite-d1";
import { makeTestEnv, makeMemoryKV } from "../helpers/make-env";
import { req } from "../helpers/make-request";
import { initializeDatabase, resetDatabaseInit } from "../../src/db/init";
import { setDbReady } from "../../src/runtime/state";
import type { Env } from "../../src/env";

const ctx = { waitUntil: (_: Promise<unknown>) => {} } as any;

let sq: SqliteD1 | null = null;
afterEach(() => { sq?.close(); sq = null; setDbReady(false); });

function dbOf(s: SqliteD1) {
  return { prepare: (sql: string) => s.db.prepare(sql), exec: (sql: string) => s.db.exec(sql), batch: (stmts: any[]) => s.db.batch(stmts) };
}

describe("push trigger brake (run + test shared)", () => {
  it("brakes a looping identity across both faces: 429 private no-store no CORS", async () => {
    sq = makeSqliteD1();
    resetDatabaseInit();
    await initializeDatabase({ DB: dbOf(sq) } as unknown as Env);
    setDbReady(true);
    const env = makeTestEnv(dbOf(sq) as any, { OAUTH_KV: makeMemoryKV() });

    let deny: Response | undefined;
    let ok = 0;
    for (let i = 0; i < 15; i++) {
      // Rotate faces: the shared bucket must not reset.
      const path = i % 2 === 0 ? "/push/test" : "/push/run";
      const res = await worker.fetch(req("POST", path), env, ctx);
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(200);
      ok++;
    }
    expect(deny).toBeDefined();
    expect(ok).toBeLessThanOrEqual(10);
    expect(deny!.headers.get("Cache-Control")).toBe("private, no-store");
    expect(deny!.headers.get("Retry-After")).toBe("60");
    expect(deny!.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });
});
