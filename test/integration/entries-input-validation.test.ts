/**
 * Entry lifecycle/mutation input validation (registry:
 * docs/firewall-registry/README.md).
 *
 * POST /forget, /restore, /undo, /undo/group, /share and /status
 * typed their bodies as strings but never checked at runtime: a
 * numeric id hit `.trim()` and crashed 500, a null/array/string
 * body crashed on field access. Capture writes were sealed last
 * batch; these sibling faces were left. Bad params must 400
 * before any paid read or brake burn.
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

describe("entry lifecycle/mutation input validation", () => {
  it("garbage forget/restore/undo/share/status bodies 400 with zero config reads and no brake burn, legit still works", async () => {
    const bad: Array<[string, unknown]> = [
      ["/forget", { id: 123 }],
      ["/forget", null],
      ["/restore", { id: 123 }],
      ["/restore", ["id"]],
      ["/undo", { id: 123 }],
      ["/undo", "just-a-string"],
      ["/undo/group", null],
      ["/undo/group", { group: 123 }],
      ["/share", { id: 123 }],
      ["/status", { id: 123, status: "canonical" }],
    ];
    // 15 rounds x 10 bodies = 150 calls, past the 120/min
    // entry-write bucket: if garbage counted, this would 429.
    for (let round = 0; round < 15; round++) {
      for (const [path, body] of bad) {
        expect((await call(path, body)).status).toBe(400);
      }
    }
    expect(configGets).toBe(0);

    const captured = await call("/capture", { content: "a legit memory about lifecycle validation", source: "api", tags: ["系统"] });
    expect(captured.status).toBe(200);
    const { id } = (await captured.json()) as { id: string };
    expect(id).toBeTruthy();
    expect((await call("/forget", { id })).status).toBe(200);
    expect((await call("/restore", { id })).status).toBe(200);
  }, 120_000);
});
