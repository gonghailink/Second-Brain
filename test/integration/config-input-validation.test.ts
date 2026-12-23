/**
 * Config patch input validation (registry:
 * docs/firewall-registry/README.md).
 *
 * PATCH /config checked body shape (object) in the route but
 * per-key validity only inside writeOverrides — after the
 * entry-write brake was counted, and after the TEAM_MODE="off"
 * headcount D1 read when a garbage companion key rode along.
 * An empty patch was worse: it counted the brake, read the
 * override blob, and rewrote it to KV (1,000 writes/day) while
 * changing nothing. Per-key validation is pure (validateStrict
 * reads no KV/D1), so garbage and empty patches must 400
 * before the headcount, the brake, and any KV access. Merged
 * invariant checks still run in writeOverrides, after the
 * brake, because they need the stored overrides.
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
let configPuts = 0;

function call(body: unknown): Promise<Response> {
  return worker.fetch(
    new Request("http://localhost/config", {
      method: "PATCH",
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
  const rawPut = kv.put.bind(kv);
  (kv as any).get = async (keyOrKeys: string | string[], type?: string) => {
    const keys = Array.isArray(keyOrKeys) ? keyOrKeys : [keyOrKeys];
    if (keys.includes("config:overrides")) configGets++;
    return rawGet(keyOrKeys as any, type as any);
  };
  (kv as any).put = async (key: string, value: string, options?: unknown) => {
    if (key === "config:overrides") configPuts++;
    return rawPut(key as any, value as any, options as any);
  };
  env = makeTestEnv(undefined, { DB: sqlite.db as unknown as Env["DB"], OAUTH_KV: kv });
  await initializeDatabase(env);
  await ensureTenantBootstrap(env);
  configGets = 0;
  configPuts = 0;
});

afterEach(() => {
  sqlite?.close();
});

describe("config patch input validation", () => {
  it("garbage/empty patches 400 with zero config KV access and no brake burn, legit still works", async () => {
    const bad: unknown[] = [
      {},
      { NOPE: 1 },
      { MMR_LAMBDA: "high" },
      { MMR_LAMBDA: 99 },
      { TEAM_MODE: "off", NOPE: 1 },
    ];
    // 30 rounds x 5 bodies = 150 calls, past the 120/min
    // entry-write bucket: if garbage counted, this would 429.
    for (let round = 0; round < 30; round++) {
      for (const body of bad) {
        expect((await call(body)).status).toBe(400);
      }
    }
    expect(configGets).toBe(0);
    expect(configPuts).toBe(0);

    const ok = await call({ MMR_LAMBDA: 0.42 });
    expect(ok.status).toBe(200);
    const body = (await ok.json()) as { config: Record<string, unknown> };
    expect(body.config.MMR_LAMBDA).toBe(0.42);
  }, 120_000);
});
