/**
 * Tag vocabulary brake (registry: docs/firewall-registry/README.md).
 *
 * GET /tags?counts=1 was braked, but plain GET /tags was not — and
 * the counts brake was checked only AFTER getTagVocabulary, so even
 * a braked counts call first paid the vocabulary read. Plain /tags
 * reads one KV blob per readable workspace per call, and when the
 * cached vocabulary is stale (24h) every call also queues a full
 * json_each rebuild scan behind the response (not single-flighted):
 * one member token looping in the stale window burns KV reads plus
 * repeated full-corpus D1 scans at reconnect rate. Plain and counts
 * now share the tag-counts 60/min bucket, checked before the
 * vocabulary read; the dashboard refetches on page load, so room is
 * ample, and rotating plain/counts cannot multiply it.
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

describe("tags brake (GET /tags shares tag-counts 60/min)", () => {
  it("unauthenticated burns nothing; looping plain tags gets 429 and counts shares the bucket", async () => {
    sq = makeSqliteD1();
    resetDatabaseInit();
    await initializeDatabase({ DB: dbOf(sq) } as unknown as Env);
    setDbReady(true);
    const env = makeTestEnv(dbOf(sq) as any, { OAUTH_KV: makeMemoryKV() });

    for (let i = 0; i < 70; i++) {
      const res = await worker.fetch(
        new Request("http://localhost/tags", { headers: { "cf-connecting-ip": `203.0.113.${i + 1}` } }),
        env, ctx,
      );
      expect(res.status).toBe(401);
    }

    let deny: Response | undefined;
    let ok = 0;
    for (let i = 0; i < 75; i++) {
      const res = await worker.fetch(req("GET", "/tags"), env, ctx);
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(200);
      ok++;
    }
    expect(deny, "GET /tags loop never braked").toBeDefined();
    expect(ok).toBeLessThanOrEqual(60);
    expect(deny!.headers.get("Cache-Control")).toBe("private, no-store");
    expect(deny!.headers.get("Retry-After")).toBe("60");
    expect(deny!.headers.get("Access-Control-Allow-Origin")).toBeNull();

    // Rotating to the counts face does not multiply the allowance.
    const counts = await worker.fetch(req("GET", "/tags?counts=1"), env, ctx);
    expect(counts.status).toBe(429);
  });
});
