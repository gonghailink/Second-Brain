/**
 * Listing-scan brake (registry: docs/firewall-registry/README.md).
 *
 * GET /count counts every row in the caller's scope per call, and a
 * filtered GET /list (tag/project/actor) scans the scope behind
 * leading-wildcard tags LIKE / unindexed actor predicates before its
 * LIMIT; MCP list_recent runs the same filtered query. The review
 * queues, team activity and decision ledger were braked; these listing
 * faces were left, so one member token looping a nonexistent tag or
 * /count burns D1 reads — the survival line — at reconnect rate.
 * Unfiltered /list rides the workspace_created index and stays
 * unbraked. The scan faces share one per-identity bucket so rotating
 * faces cannot multiply it.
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

describe("listing-scan brake (count + filtered list shared)", () => {
  it("bad params and unfiltered list do not burn allowance; looping identity across scan faces gets 429 private no-store no CORS", async () => {
    sq = makeSqliteD1();
    resetDatabaseInit();
    await initializeDatabase({ DB: dbOf(sq) } as unknown as Env);
    setDbReady(true);
    const env = makeTestEnv(dbOf(sq) as any, { OAUTH_KV: makeMemoryKV() });

    // Bad params are rejected before the brake: more of them than the
    // whole allowance must not spend it.
    for (let i = 0; i < 70; i++) {
      const res = await worker.fetch(req("GET", "/list?workspace=sideways&tag=nope"), env, ctx);
      expect(res.status).toBe(400);
    }
    // Unfiltered listing is index-backed and unbraked: it must not
    // spend the scan allowance either.
    for (let i = 0; i < 70; i++) {
      const res = await worker.fetch(req("GET", "/list?n=1"), env, ctx);
      expect(res.status).toBe(200);
    }

    let deny: Response | undefined;
    let ok = 0;
    const faces = ["/count", "/list?tag=no-such-tag-xyz"];
    for (let i = 0; i < 75; i++) {
      // Rotate faces: the shared bucket must not reset.
      const res = await worker.fetch(req("GET", faces[i % faces.length]), env, ctx);
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(200);
      ok++;
    }
    expect(deny).toBeDefined();
    expect(ok).toBeLessThanOrEqual(60);
    expect(deny!.headers.get("Cache-Control")).toBe("private, no-store");
    expect(deny!.headers.get("Retry-After")).toBe("60");
    expect(deny!.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });
});
