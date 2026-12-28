import { describe, it, expect, beforeEach } from "vitest";
import { parseStoredRowidCursor, runFtsBackfill, checkFtsIntegrity } from "../../src/db/fts-backfill";
import { FTS_BACKFILL_CURSOR_KV_KEY, FTS_CONTENT_CHECK_CURSOR_KV_KEY, FTS_READY_KV_KEY } from "../../src/constants";
import { makeTestEnv, makeMemoryKV } from "../helpers/make-env";
import { makeSqliteD1, type SqliteD1 } from "../helpers/sqlite-d1";
import type { Env } from "../../src/env";

// Brain143: both FTS cursors were bare Number(KV) reads. A corrupt
// content-check cursor read as NaN, matched nothing, and was written back
// as "NaN" every night — the drift check dead forever. Only the producer's
// canonical String(rowid) shape is trusted now; anything else restarts at 0.

let d1: SqliteD1;
const envFor = (sqlite: SqliteD1): Env =>
  makeTestEnv(undefined, { DB: sqlite.db as unknown as D1Database, OAUTH_KV: makeMemoryKV() });
const seed = (sqlite: SqliteD1, n: number) => {
  for (let i = 1; i <= n; i++) {
    sqlite.db.prepare(`INSERT INTO entries (id, content, created_at) VALUES (?, ?, ?)`)
      .bind(`e${i}`, `memory number ${i} about dashboards`, i).run();
  }
};
const shadowOf = async (sqlite: SqliteD1) =>
  (await sqlite.db.prepare(`SELECT rowid, id, content FROM entries_fts ORDER BY rowid`).all()).results;
const sourceOf = async (sqlite: SqliteD1) =>
  (await sqlite.db.prepare(`SELECT rowid, id, content FROM entries ORDER BY rowid`).all()).results;

describe("parseStoredRowidCursor", () => {
  it("trusts only the producer's canonical rowid shape", () => {
    expect(parseStoredRowidCursor(null)).toBe(0);
    expect(parseStoredRowidCursor("0")).toBe(0);
    expect(parseStoredRowidCursor("200")).toBe(200);
    expect(parseStoredRowidCursor("9007199254740991")).toBe(9007199254740991);
    for (const bad of ["abc", "NaN", "Infinity", "1e999", "1e3", "0x10", "1.5", "-5",
      "-1000000000", " 12", "12 ", "+12", "012", "", "9007199254740993", "99999999999999999"]) {
      expect(parseStoredRowidCursor(bad), bad).toBe(0);
    }
  });
});

describe("corrupt stored FTS cursors", () => {
  beforeEach(() => { d1 = makeSqliteD1(); });

  it("a NaN content-check cursor no longer wedges the drift check", async () => {
    seed(d1, 7);
    const env = envFor(d1);
    await env.OAUTH_KV.put(FTS_READY_KV_KEY, "1");
    await env.OAUTH_KV.put(FTS_CONTENT_CHECK_CURSOR_KV_KEY, "NaN");
    const staleRowid = (await d1.db.prepare(`SELECT rowid FROM entries WHERE id = 'e1'`).first() as { rowid: number }).rowid;
    await d1.db.prepare(`UPDATE entries_fts SET content = 'stale orchid payload' WHERE rowid = ?`).bind(staleRowid).run();

    expect(await checkFtsIntegrity(env)).toEqual({ healthy: true });
    expect(await shadowOf(d1)).toEqual(await sourceOf(d1)); // healed, not skipped
    expect(await env.OAUTH_KV.get(FTS_CONTENT_CHECK_CURSOR_KV_KEY)).toBe("0"); // wrapped, not "NaN"
  });

  it("a fractional backfill cursor restarts instead of skipping rows", async () => {
    seed(d1, 5);
    await d1.db.prepare(`DELETE FROM entries_fts`).run();
    const env = envFor(d1);
    await env.OAUTH_KV.put(FTS_BACKFILL_CURSOR_KV_KEY, "1.5");

    expect(await runFtsBackfill(env)).toEqual({ indexed: 5, done: true });
    expect(await shadowOf(d1)).toEqual(await sourceOf(d1)); // rowid 1 not skipped
    expect(await env.OAUTH_KV.get(FTS_READY_KV_KEY)).toBe("1");
  });
});
