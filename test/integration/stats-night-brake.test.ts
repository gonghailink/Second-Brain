/**
 * Night-summary brake (registry: docs/firewall-registry/README.md).
 *
 * GET /stats/night looks cheap but every call reads one KV record per
 * readable workspace (personal plus every company team, admins also
 * the legacy "" bucket) in a single Promise.all fan-out, open to
 * every member, with no brake. One member token looping burns KV
 * reads at reconnect rate, scaled by team count. Own 60/min bucket:
 * the dashboard reads it on open, so room is ample.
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

describe("stats-night brake (GET /stats/night 60/min)", () => {
  it("unauthenticated burns nothing; looping night summary gets 429 private no-store", async () => {
    sq = makeSqliteD1();
    resetDatabaseInit();
    await initializeDatabase({ DB: dbOf(sq) } as unknown as Env);
    setDbReady(true);
    const env = makeTestEnv(dbOf(sq) as any, { OAUTH_KV: makeMemoryKV() });

    for (let i = 0; i < 70; i++) {
      const res = await worker.fetch(
        new Request("http://localhost/stats/night", { headers: { "cf-connecting-ip": `203.0.113.${i + 1}` } }),
        env, ctx,
      );
      expect(res.status).toBe(401);
    }

    let deny: Response | undefined;
    let ok = 0;
    for (let i = 0; i < 75; i++) {
      const res = await worker.fetch(req("GET", "/stats/night"), env, ctx);
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(200);
      ok++;
    }
    expect(deny, "GET /stats/night loop never braked").toBeDefined();
    expect(ok).toBeLessThanOrEqual(60);
    expect(deny!.headers.get("Cache-Control")).toBe("private, no-store");
    expect(deny!.headers.get("Retry-After")).toBe("60");
    expect(deny!.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });
});
