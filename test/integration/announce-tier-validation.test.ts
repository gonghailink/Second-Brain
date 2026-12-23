/**
 * Announce tier validation (registry: docs/firewall-registry/README.md).
 *
 * POST /internal/announce never validated ?tier= — anything that was
 * not exactly "dg" silently coerced to "rt", so a garbage tier burned
 * the announce brake, a watermark KV read and the entry_events scan
 * (and could publish + advance the rt watermark) for a no-work call.
 * The connections type and recall kind faces were sealed for the same
 * shape; this face was left. An explicit unknown tier must 400 before
 * the brake; an absent tier keeps the rt default.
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

describe("announce tier validation", () => {
  it("refuses a garbage tier before the brake; legit tiers keep working", async () => {
    sq = makeSqliteD1();
    resetDatabaseInit();
    await initializeDatabase({ DB: dbOf(sq) } as unknown as Env);
    setDbReady(true);
    const env = makeTestEnv(dbOf(sq) as any, {
      OAUTH_KV: makeMemoryKV(),
      MESH_ANNOUNCE_TOKEN: "test-announce-token",
    } as any);

    // More garbage calls than the 10/min brake: every one 400s and
    // none burns allowance.
    for (let i = 0; i < 15; i++) {
      const res = await worker.fetch(req("POST", "/internal/announce?tier=not_a_real_tier"), env, ctx);
      expect(res.status).toBe(400);
    }

    const rt = await worker.fetch(req("POST", "/internal/announce?tier=rt"), env, ctx);
    expect(rt.status).toBe(200);
    const dg = await worker.fetch(req("POST", "/internal/announce?tier=dg"), env, ctx);
    expect(dg.status).toBe(200);
    const absent = await worker.fetch(req("POST", "/internal/announce"), env, ctx);
    expect(absent.status).toBe(200);
  });
});
