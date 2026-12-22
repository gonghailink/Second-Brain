/**
 * Announce trigger brake (registry: docs/firewall-registry/README.md).
 *
 * POST /internal/announce is admin/announcer-only, but had no brake:
 * every call reads the watermark KV, scans entry_events joined to
 * entries (LIMIT 300), and — when events are pending — publishes to
 * the team mesh over an external fetch and writes the watermark KV.
 * The push triggers were braked for exactly this shape (external
 * fetch + KV write per call, the 1,000/day free KV allowance); this
 * same-shape trigger was left, so one admin token or a runaway cron
 * poker looping it burns KV writes, external fetches and D1 reads at
 * reconnect rate. Legitimate cadence is rt once a minute plus dg
 * every fifteen, so 10/min leaves retries ample room.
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

describe("announce trigger brake", () => {
  it("brakes a looping identity across both tiers: 429 private no-store no CORS", async () => {
    sq = makeSqliteD1();
    resetDatabaseInit();
    await initializeDatabase({ DB: dbOf(sq) } as unknown as Env);
    setDbReady(true);
    const env = makeTestEnv(dbOf(sq) as any, {
      OAUTH_KV: makeMemoryKV(),
      MESH_ANNOUNCE_TOKEN: "test-announce-token",
    } as any);

    let deny: Response | undefined;
    let ok = 0;
    for (let i = 0; i < 15; i++) {
      // Rotate tiers: the shared bucket must not reset.
      const path = i % 2 === 0 ? "/internal/announce?tier=rt" : "/internal/announce?tier=dg";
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
