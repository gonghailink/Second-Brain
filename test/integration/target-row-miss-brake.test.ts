/**
 * Target-row miss brake (registry: docs/firewall-registry/README.md).
 *
 * The entry-write faces that act on a target row (REST forget /
 * restore / status / link / unlink / append / update and their MCP
 * twins, plus resolve confirm/dismiss) read the target row BEFORE
 * the entry-write brake, and their no-work answers (not found,
 * forbidden, cross-workspace, kind mismatch, mirror, too large)
 * return before the brake is ever checked — so a miss counts
 * nothing and looping an invented id burns one or two D1 row reads
 * per call at reconnect rate, unbounded: the bucket never spends
 * because the miss branch never reaches it. Append/update already
 * peek a spent bucket ahead of the row read; the other faces do
 * not even peek, and undo pays its scope reads ahead of the brake
 * on every looped call once spent.
 *
 * No-work answers that paid a target-row read now count against
 * the shared entry-write bucket (same calibre as the integration
 * miss brakes and the TEAM_MODE=off refusal), and every face
 * peeks a spent bucket before the row read: an honest typo still
 * gets its 404, a loop is capped at the bucket limit, and once
 * spent the answer is 429 with zero target-row reads.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import worker from "../../src/index";
import { makeSqliteD1, type SqliteD1 } from "../helpers/sqlite-d1";
import { makeTestEnv, makeMemoryKV } from "../helpers/make-env";
import { resetDatabaseInit, initializeDatabase } from "../../src/db/init";
import { ensureTenantBootstrap } from "../../src/lib/tenancy";
import type { Env } from "../../src/env";

const ctx = { waitUntil: (_: Promise<any>) => {} } as ExecutionContext;
const ADMIN = "test-token";

let sqlite: SqliteD1;
let env: Env;
let rowReads = 0;

function post(path: string, token: string | null, body: unknown): Promise<Response> {
  return worker.fetch(
    new Request(`http://localhost${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    }),
    env,
    ctx,
  );
}

beforeEach(async () => {
  resetDatabaseInit();
  sqlite = makeSqliteD1();
  const rawPrepare = sqlite.db.prepare.bind(sqlite.db);
  (sqlite.db as any).prepare = (sql: string) => {
    if (/FROM entries WHERE id = \?/.test(sql)) rowReads++;
    return rawPrepare(sql);
  };
  rowReads = 0;
  env = makeTestEnv(undefined, {
    DB: sqlite.db as unknown as Env["DB"],
    OAUTH_KV: makeMemoryKV(),
  });
  await initializeDatabase(env);
  await ensureTenantBootstrap(env);
  rowReads = 0;
});

afterEach(() => {
  sqlite?.close();
});

describe("target-row miss counts against the entry-write brake", () => {
  it("looping forget on an invented id is capped: 404s up to the bucket, then 429 with zero row reads", async () => {
    // Unauthenticated and bad-param burns nothing, pays no row read.
    expect((await post("/forget", null, { id: "nope" })).status).toBe(401);
    expect((await post("/forget", ADMIN, {})).status).toBe(400);
    expect(rowReads).toBe(0);

    // Honest miss first: 404, one row read.
    expect((await post("/forget", ADMIN, { id: "nope" })).status).toBe(404);
    expect(rowReads).toBe(1);

    // The bucket is 120/min shared: misses must spend it.
    let status = 0;
    let calls = 1;
    for (let i = 0; i < 140; i++) {
      status = (await post("/forget", ADMIN, { id: "nope" })).status;
      calls++;
      if (status === 429) break;
      expect(status).toBe(404);
    }
    expect(status).toBe(429);
    expect(calls).toBeLessThanOrEqual(121);

    // Once spent, further misses are 429 with zero row reads, and
    // the deny face is private no-store / Retry-After / no CORS.
    const readsAtDeny = rowReads;
    const deny = await post("/forget", ADMIN, { id: "nope" });
    expect(deny.status).toBe(429);
    expect(rowReads).toBe(readsAtDeny);
    expect(deny.headers.get("cache-control")).toContain("private");
    expect(deny.headers.get("cache-control")).toContain("no-store");
    expect(deny.headers.get("retry-after")).toBe("60");
    expect(deny.headers.get("access-control-allow-origin")).toBeNull();
  }, 120_000);

  it("status/link/append misses share the same bucket (rotating faces cannot multiply)", async () => {
    // 40 misses per face x 3 faces = the whole 120 bucket; the
    // next miss on any face must be 429.
    for (let i = 0; i < 40; i++) {
      expect((await post("/status", ADMIN, { id: "nope", status: "draft" })).status).toBe(404);
    }
    for (let i = 0; i < 40; i++) {
      expect((await post("/link", ADMIN, { source_id: "nope", target_id: "nope2", type: "relates_to" })).status).toBe(404);
    }
    for (let i = 0; i < 40; i++) {
      expect((await post("/append", ADMIN, { id: "nope", addition: "x" })).status).toBe(404);
    }
    expect((await post("/forget", ADMIN, { id: "nope" })).status).toBe(429);
  }, 120_000);
});
