/**
 * Review-queue brake (registry: docs/firewall-registry/README.md).
 *
 * GET /patterns, GET /stale and GET /loops each run two scoped scans
 * per call (page + COUNT) behind leading-wildcard tags LIKE predicates
 * no index can serve, so every scoped entry is visited twice per call.
 * The brief/stats/standing scan faces were braked one by one; these
 * three review queues were left, so one member token looping any of
 * them burns D1 reads — the survival line — at reconnect rate. They
 * share one per-identity bucket so rotating faces cannot multiply it.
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

describe("review-queue brake (patterns + stale + loops shared)", () => {
  it("bad params do not burn allowance; looping identity across faces gets 429 private no-store no CORS", async () => {
    sq = makeSqliteD1();
    resetDatabaseInit();
    await initializeDatabase({ DB: dbOf(sq) } as unknown as Env);
    setDbReady(true);
    const env = makeTestEnv(dbOf(sq) as any, { OAUTH_KV: makeMemoryKV() });

    // Bad params are rejected before the brake: more of them than the
    // whole allowance must not spend it.
    for (let i = 0; i < 70; i++) {
      const res = await worker.fetch(req("GET", "/patterns?limit=abc"), env, ctx);
      expect(res.status).toBe(400);
    }
    const badDirection = await worker.fetch(req("GET", "/loops?direction=sideways"), env, ctx);
    expect(badDirection.status).toBe(400);

    let deny: Response | undefined;
    let ok = 0;
    const faces = ["/patterns?limit=1", "/stale?limit=1", "/loops?limit=1"];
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
