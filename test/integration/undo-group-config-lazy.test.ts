/**
 * Undo-group config read laziness (registry:
 * docs/firewall-registry/README.md).
 *
 * POST /undo/group and MCP undo(group) each resolved config from
 * KV before undoGroup decoded the group key: a malformed or
 * foreign group string — the no-work 404 answer — paid one config
 * KV read per call inside the entry-write brake (charged five
 * units a call). Looping invented group strings therefore burned
 * a config read per miss on top of the brake units. Config is
 * now resolved lazily, only once the group key decodes to a real
 * group shape and membership is actually re-derived.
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

function post(path: string, body: unknown): Promise<Response> {
  return worker.fetch(
    new Request(`http://localhost${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${ADMIN}` },
      body: JSON.stringify(body),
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

describe("undo-group lazy config read", () => {
  it("malformed group pays zero config KV reads", async () => {
    configGets = 0;
    const res = await post("/undo/group", { group: "not-a-real-group" });
    expect(res.status).toBe(404);
    expect(configGets).toBe(0);
  }, 120_000);

  it("decodable group still resolves config and answers", async () => {
    const group = Buffer.from(
      JSON.stringify({ f: "status", a: "nobody", c: null, s: 0, e: 1 }),
    ).toString("base64url");
    configGets = 0;
    const res = await post("/undo/group", { group });
    expect(res.status).toBe(200);
    expect(configGets).toBeGreaterThanOrEqual(1);
  }, 120_000);
});
