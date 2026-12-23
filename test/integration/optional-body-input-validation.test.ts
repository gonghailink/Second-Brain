/**
 * Optional-body write input validation (registry:
 * docs/firewall-registry/README.md).
 *
 * POST /chat, /jev/run and the integration move/disconnect faces
 * take an optional/empty body and typed it as an object without a
 * runtime shape check: a null body crashed on field access (500),
 * garbage fields were silently ignored while the expensive work
 * still ran (jev defaults, chat brake), a string purge:"false"
 * was truthy and started a purge, and move/disconnect garbage
 * paid bootstrap/KV reads before answering. Sibling write faces
 * were sealed in earlier batches; these were left. Bad params
 * must 400 before any paid read or brake burn; an empty body
 * keeps its documented defaults.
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

function call(path: string, body?: unknown): Promise<Response> {
  return worker.fetch(
    new Request(`http://localhost${path}`, {
      method: "POST",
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
});

afterEach(() => {
  sqlite?.close();
});

describe("optional-body write input validation", () => {
  it("garbage bodies 400 with zero config reads and no brake burn, empty-body defaults still work", async () => {
    const bad: Array<[string, unknown]> = [
      ["/chat", null],
      ["/chat", []],
      ["/chat", "x"],
      ["/jev/run", null],
      ["/jev/run", []],
      ["/jev/run", { mode: 123 }],
      ["/jev/run", { mode: "bogus" }],
      ["/jev/run", { limit: "5" }],
      ["/jev/run", { entry_ids: "x" }],
      ["/jev/run", { entry_ids: [123] }],
      ["/jev/run", { entry_ids: Array.from({ length: 101 }, (_, i) => `id-${i}`) }],
      ["/integrations/notion/move", null],
      ["/integrations/notion/move", []],
      ["/integrations/notion/move", { cursor: 123 }],
      ["/integrations/notion/move", { expectedTarget: 123 }],
      ["/integrations/notion/disconnect", null],
      ["/integrations/notion/disconnect", []],
      ["/integrations/notion/disconnect", { purge: "false" }],
      ["/integrations/notion/disconnect", { purge: 1 }],
      ["/integrations/notion/disconnect", { cursor: 123 }],
    ];
    // Integration garbage counts as a per-IP miss by design, so
    // those faces run once; chat/jev garbage must burn nothing:
    // 4 rounds x 11 bodies = 44 calls past the chat (30/min) and
    // admin-batch (10/min) bucket edges, never 429.
    for (const [path, body] of bad.filter(([path]) => path.startsWith("/integrations"))) {
      expect((await call(path, body)).status, `${path} ${JSON.stringify(body)}`).toBe(400);
    }
    for (let round = 0; round < 4; round++) {
      for (const [path, body] of bad.filter(([path]) => !path.startsWith("/integrations"))) {
        expect((await call(path, body)).status, `${path} ${JSON.stringify(body)}`).toBe(400);
      }
    }
    expect(configGets).toBe(0);

    // Empty body keeps jev defaults (mode off / unconfigured
    // provider answers a summary, never a crash).
    const jev = await call("/jev/run");
    expect(jev.status).toBe(200);
    // Not-connected move/disconnect keep their honest 404.
    expect((await call("/integrations/notion/move", {})).status).toBe(404);
    expect((await call("/integrations/notion/disconnect", {})).status).toBe(404);
  }, 120_000);
});
