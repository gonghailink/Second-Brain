/**
 * Project input validation (registry: docs/firewall-registry/README.md).
 *
 * POST /projects and PATCH /projects/:slug validated their fields
 * only inside createProject/updateProject — after writeContextFor
 * paid a config KV read (POST) or targetWorkspace paid a registry
 * D1 read (PATCH), and after the entry-write brake was counted.
 * Looping a garbage name/status/aliases therefore burned config
 * reads, registry reads and brake allowance for a no-work 400 —
 * bad params must burn nothing, the calibre every sibling face
 * already keeps (connections ?type=, recall ?kind=, chat body).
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
let configGets = 0;
let registryReads = 0;

function call(method: string, path: string, body?: unknown): Promise<Response> {
  return worker.fetch(
    new Request(`http://localhost${path}`, {
      method,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${ADMIN}` },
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
  const kv = makeMemoryKV();
  const rawGet = kv.get.bind(kv);
  (kv as any).get = async (keyOrKeys: string | string[], type?: string) => {
    const keys = Array.isArray(keyOrKeys) ? keyOrKeys : [keyOrKeys];
    if (keys.includes("config:overrides")) configGets++;
    return rawGet(keyOrKeys as any, type as any);
  };
  env = makeTestEnv(undefined, { DB: sqlite.db as unknown as Env["DB"], OAUTH_KV: kv });
  await initializeDatabase(env);
  await ensureTenantBootstrap(env);
  configGets = 0;
  registryReads = 0;
});

afterEach(() => {
  sqlite?.close();
});

describe("project write input validation", () => {
  it("garbage create/patch bodies 400 with zero config/registry reads and no brake burn, legit still works", async () => {
    const badCreates: unknown[] = [
      { name: 123 },
      { name: "   " },
      { id: "Bad Slug!", name: "Fresh" },
      { name: "Fresh", aliases: "not-an-array" },
      { name: "Fresh", aliases: ["kind:episodic"] },
      { name: "Fresh", description: "x".repeat(1001) },
      { name: "Fresh", team: 123 },
    ];
    const badPatches: unknown[] = [
      { status: "deleted" },
      { name: 123 },
      { aliases: ["project:other"] },
      {},
    ];
    // 25 rounds x 11 bodies = 275 calls, past the 120/min
    // entry-write bucket: if garbage counted, this would 429.
    for (let round = 0; round < 25; round++) {
      for (const body of badCreates) {
        expect((await call("POST", "/projects", body)).status).toBe(400);
      }
      for (const body of badPatches) {
        expect((await call("PATCH", "/projects/fresh", body)).status).toBe(400);
      }
    }
    expect(configGets).toBe(0);
    expect(registryReads).toBe(0);

    const created = await call("POST", "/projects", { id: "fresh", name: "Fresh", aliases: ["topic"] });
    expect(created.status).toBe(201);
    const patched = await call("PATCH", "/projects/fresh", { status: "archived" });
    expect(patched.status).toBe(200);
  }, 120_000);
});
