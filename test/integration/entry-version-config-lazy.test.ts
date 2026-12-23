/**
 * Entry-version config read laziness (registry:
 * docs/firewall-registry/README.md).
 *
 * GET /entry/version and MCP get(id, version) each resolved
 * config from KV before readEntryVersion read the target row:
 * an invented id — the no-work not_visible answer — paid one
 * config KV read per call inside the entry-history brake.
 * Looping invented ids therefore burned a config read per miss
 * on top of the brake units (same shape as the undo face
 * sealed before it). Config is now resolved lazily, only once
 * a readable row's version chain actually needs it; the pruned
 * message resolves it then for VERSION_KEEP.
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
  const kv = makeMemoryKV();
  const rawGet = kv.get.bind(kv);
  (kv as any).get = async (keyOrKeys: string | string[], type?: string) => {
    const keys = Array.isArray(keyOrKeys) ? keyOrKeys : [keyOrKeys];
    if (keys.includes("config:overrides")) configGets++;
    return rawGet(keyOrKeys as any, type as any);
  };
  configGets = 0;
  env = makeTestEnv(undefined, { DB: sqlite.db as unknown as Env["DB"], OAUTH_KV: kv });
  await initializeDatabase(env);
  await ensureTenantBootstrap(env);
});

afterEach(() => {
  sqlite?.close();
});

describe("entry version lazy config read", () => {
  it("invented id pays zero config KV reads", async () => {
    configGets = 0;
    const res = await call("GET", "/entry/version?id=no-such-entry&seq=1");
    expect(res.status).toBe(404);
    expect(configGets).toBe(0);
  }, 120_000);

  it("real version read still resolves config and answers", async () => {
    const cap = await call("POST", "/capture", { content: "entry version config lazy probe" });
    expect(cap.status).toBe(200);
    const { id } = await cap.json() as { id: string };
    const upd = await call("POST", "/update", { id, content: "entry version config lazy probe, edited" });
    expect(upd.status).toBe(200);
    configGets = 0;
    const res = await call("GET", `/entry/version?id=${id}&seq=1`);
    expect(res.status).toBe(200);
    expect(configGets).toBeGreaterThanOrEqual(1);
  }, 120_000);
});
