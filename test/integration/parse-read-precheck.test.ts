/**
 * Brake-spent parse-read precheck (registry: docs/firewall-registry/README.md).
 *
 * REST /brief and filtered /list (plus the MCP brief/list_recent/digest
 * twins) resolve ?project= / ?actor= against the registry/roster
 * BEFORE their expensive-read brake — parameter validation first, so
 * bad input burns no allowance, and unknown names count against the
 * project/actor miss brakes. But a KNOWN project/actor still pays the
 * registry/roster D1 read on every call, so once the brief/listing
 * bucket is spent, looping a valid filtered request still burns that
 * parse read ahead of the brake that refuses it: the brake bounds the
 * brief/scan but not the parse reads in front of it (same shape as
 * the brake-spent config-read precheck).
 *
 * Peek the bucket after identity/cheap validation, before project/
 * actor resolution: spent means 429 with zero registry/roster reads.
 * The peek counts nothing, so bad input while unspent still burns no
 * allowance; while spent, even bad input waits the window.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import worker from "../../src/index";
import { makeSqliteD1, type SqliteD1 } from "../helpers/sqlite-d1";
import { makeTestEnv, makeMemoryKV } from "../helpers/make-env";
import { resetDatabaseInit, initializeDatabase } from "../../src/db/init";
import { ensureTenantBootstrap } from "../../src/lib/tenancy";
import { createMember } from "../../src/lib/team-admin";
import type { Env } from "../../src/env";

const ctx = { waitUntil: (_: Promise<any>) => {} } as ExecutionContext;
const ADMIN = "test-token";

let sqlite: SqliteD1;
let env: Env;
let parseReads = 0;

function get(path: string, token: string = ADMIN): Promise<Response> {
  return worker.fetch(
    new Request(`http://localhost${path}`, {
      headers: { Authorization: `Bearer ${token}` },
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
    if (/FROM projects\b/.test(sql) || /SELECT DISTINCT u\.id AS userId/.test(sql)) parseReads++;
    return rawPrepare(sql);
  };
  parseReads = 0;
  env = makeTestEnv(undefined, {
    DB: sqlite.db as unknown as Env["DB"],
    OAUTH_KV: makeMemoryKV(),
  });
  await initializeDatabase(env);
  await ensureTenantBootstrap(env);
  await createMember(env, { name: "Bob" });
  const created = await worker.fetch(
    new Request("http://localhost/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${ADMIN}` },
      body: JSON.stringify({ name: "Probe" }),
    }),
    env,
    ctx,
  );
  expect(created.status).toBe(201);
});

afterEach(() => {
  sqlite?.close();
});

describe("brake-spent parse-read precheck", () => {
  it("brief bucket spent: /brief?project=known 429 with zero registry reads", async () => {
    let deny: Response | undefined;
    for (let i = 0; i < 40; i++) {
      const res = await get("/brief");
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(200);
    }
    expect(deny).toBeDefined();

    for (const path of ["/brief?project=probe", "/brief?lean=1&project=probe"]) {
      parseReads = 0;
      const res = await get(path);
      expect(res.status).toBe(429);
      expect(parseReads).toBe(0);
      expect(res.headers.get("cache-control")).toContain("private");
      expect(res.headers.get("cache-control")).toContain("no-store");
      expect(res.headers.get("retry-after")).toBe("60");
      expect(res.headers.get("access-control-allow-origin")).toBeNull();
    }
  }, 120_000);

  it("listing bucket spent: filtered /list 429 with zero registry/roster reads", async () => {
    let deny: Response | undefined;
    for (let i = 0; i < 70; i++) {
      const res = await get("/list?tag=probe-tag");
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(200);
    }
    expect(deny).toBeDefined();

    for (const path of ["/list?project=probe", "/list?actor=Bob"]) {
      parseReads = 0;
      const res = await get(path);
      expect(res.status).toBe(429);
      expect(parseReads).toBe(0);
      expect(res.headers.get("cache-control")).toContain("private");
      expect(res.headers.get("cache-control")).toContain("no-store");
      expect(res.headers.get("retry-after")).toBe("60");
      expect(res.headers.get("access-control-allow-origin")).toBeNull();
    }

    // Unfiltered listing rides the index and stays unbraked.
    expect((await get("/list")).status).toBe(200);
  }, 120_000);
});
