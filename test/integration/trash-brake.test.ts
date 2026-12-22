/**
 * Trash-listing brake (registry: docs/firewall-registry/README.md).
 *
 * GET /trash and MCP list_recent(in_trash) are the listing-scan
 * shape left unbraked: per workspace the page query walks the
 * (workspace_id, deleted_at) index, but a non-admin member's
 * company page carries the residual actor_id = me predicate the
 * index cannot serve, so a member who deleted little scans the
 * whole company trash before LIMIT answers; the page then pays
 * the deleted-event ROW_NUMBER lookup on top. One member token
 * looping either face (or rotating REST/MCP) burns D1 reads —
 * the survival line — at reconnect rate. Both faces ride the
 * listing-scan bucket so rotating cannot multiply the allowance.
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

describe("trash brake (REST + MCP twin, shared listing-scan bucket)", () => {
  it("unauthenticated/bad params burn nothing; looping /trash gets 429 and sibling listing faces share the bucket", async () => {
    sq = makeSqliteD1();
    resetDatabaseInit();
    await initializeDatabase({ DB: dbOf(sq) } as unknown as Env);
    setDbReady(true);
    const env = makeTestEnv(dbOf(sq) as any, { OAUTH_KV: makeMemoryKV() });

    // Unauthenticated calls are refused before the brake and must not
    // burn the allowance (distinct IPs so the per-IP failure brake
    // does not mask the result).
    for (let i = 0; i < 70; i++) {
      const res = await worker.fetch(
        new Request("http://localhost/trash", { headers: { "cf-connecting-ip": `203.0.113.${i + 1}` } }),
        env, ctx,
      );
      expect(res.status).toBe(401);
    }

    // Bad params are refused before the brake too.
    for (let i = 0; i < 70; i++) {
      const res = await worker.fetch(req("GET", "/trash?limit=999"), env, ctx);
      expect(res.status).toBe(400);
    }

    let deny: Response | undefined;
    let ok = 0;
    for (let i = 0; i < 75; i++) {
      const res = await worker.fetch(req("GET", "/trash?limit=1"), env, ctx);
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(200);
      ok++;
    }
    expect(deny, "/trash loop never braked").toBeDefined();
    expect(ok).toBeLessThanOrEqual(60);
    expect(deny!.headers.get("Cache-Control")).toBe("private, no-store");
    expect(deny!.headers.get("Retry-After")).toBe("60");
    expect(deny!.headers.get("Access-Control-Allow-Origin")).toBeNull();

    // Sibling listing-scan faces share the bucket: rotating cannot
    // multiply it.
    expect((await worker.fetch(req("GET", "/count"), env, ctx)).status).toBe(429);
  });
});
