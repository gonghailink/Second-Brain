/**
 * Project-write miss brake (registry: docs/firewall-registry/README.md).
 *
 * PATCH/DELETE /projects/:slug resolve the target workspace BEFORE
 * the entry-write brake: without workspace/team params that pays a
 * getProject registry D1 read, and the unknown-slug 404 (and the
 * ambiguous-slug 400) return before the brake is ever checked — so
 * a miss counts nothing and looping invented slugs burns a registry
 * read per call at reconnect rate, unbounded: the bucket never
 * spends because the miss branch never reaches it. POST /projects
 * pays a resolveConfig KV read in writeContextFor ahead of the
 * brake the same way, so a spent bucket still burned it per call.
 *
 * Paid-read no-work answers now count against the shared
 * entry-write bucket (same calibre as the target-row miss brake),
 * and every project write face peeks a spent bucket before the
 * resolution read: an honest typo still gets its 404, a loop is
 * capped at the bucket limit, and once spent the answer is 429
 * with zero registry reads.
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
let registryReads = 0;

function call(method: string, path: string, token: string | null, body?: unknown): Promise<Response> {
  return worker.fetch(
    new Request(`http://localhost${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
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
    if (/FROM projects WHERE/.test(sql)) registryReads++;
    return rawPrepare(sql);
  };
  registryReads = 0;
  env = makeTestEnv(undefined, {
    DB: sqlite.db as unknown as Env["DB"],
    OAUTH_KV: makeMemoryKV(),
  });
  await initializeDatabase(env);
  await ensureTenantBootstrap(env);
  registryReads = 0;
});

afterEach(() => {
  sqlite?.close();
});

describe("project-write miss counts against the entry-write brake", () => {
  it("looping PATCH/DELETE on invented slugs is capped: 404s up to the bucket, then 429 with zero registry reads", async () => {
    // Unauthenticated and bad-slug burns nothing, pays no registry read.
    expect((await call("PATCH", "/projects/nope", null, { name: "x" })).status).toBe(401);
    expect((await call("PATCH", "/projects/Bad_Slug!", ADMIN, { name: "x" })).status).toBe(400);
    expect(registryReads).toBe(0);

    // Honest miss first: 404, one registry read.
    expect((await call("PATCH", "/projects/nope", ADMIN, { name: "x" })).status).toBe(404);
    expect(registryReads).toBe(1);

    // The bucket is 120/min shared: PATCH and DELETE misses must
    // spend the same bucket, rotating faces cannot multiply it.
    let status = 0;
    let calls = 1;
    for (let i = 0; i < 140; i++) {
      status = i % 2 === 0
        ? (await call("DELETE", "/projects/nope", ADMIN)).status
        : (await call("PATCH", "/projects/nope", ADMIN, { name: "x" })).status;
      calls++;
      if (status === 429) break;
      expect(status).toBe(404);
    }
    expect(status).toBe(429);
    expect(calls).toBeLessThanOrEqual(121);

    // Once spent, further misses — and a create, whose config read
    // sits ahead of the brake — are 429 with zero registry reads,
    // and the deny face is private no-store / Retry-After / no CORS.
    const readsAtDeny = registryReads;
    const deny = await call("PATCH", "/projects/nope", ADMIN, { name: "x" });
    expect(deny.status).toBe(429);
    expect(registryReads).toBe(readsAtDeny);
    expect(deny.headers.get("cache-control")).toContain("private");
    expect(deny.headers.get("cache-control")).toContain("no-store");
    expect(deny.headers.get("retry-after")).toBe("60");
    expect(deny.headers.get("access-control-allow-origin")).toBeNull();
    expect((await call("POST", "/projects", ADMIN, { id: "fresh", name: "Fresh" })).status).toBe(429);
    expect(registryReads).toBe(readsAtDeny);
  }, 120_000);
});
