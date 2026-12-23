/**
 * Config single-read (registry: docs/firewall-registry/README.md).
 *
 * GET /config used to read the same override blob from KV twice
 * (resolveConfig + readOverrides in parallel): double KV reads per
 * call, and a PATCH landing between the two reads made `config` and
 * `overrides` in one response disagree. One read, one snapshot.
 * (Identity resolution and the route share that one read; the
 * whole request must pay exactly one config KV read.)
 */
import { describe, it, expect, afterEach } from "vitest";
import worker from "../../src/index";
import { makeSqliteD1, type SqliteD1 } from "../helpers/sqlite-d1";
import { makeTestEnv, makeMemoryKV } from "../helpers/make-env";
import { req } from "../helpers/make-request";
import { initializeDatabase, resetDatabaseInit } from "../../src/db/init";
import { setDbReady } from "../../src/runtime/state";
import { CONFIG_KEY, DEFAULTS } from "../../src/config";
import type { Env } from "../../src/env";

const ctx = { waitUntil: (_: Promise<unknown>) => {} } as any;

let sq: SqliteD1 | null = null;
afterEach(() => { sq?.close(); sq = null; setDbReady(false); });

function dbOf(s: SqliteD1) {
  return { prepare: (sql: string) => s.db.prepare(sql), exec: (sql: string) => s.db.exec(sql), batch: (stmts: any[]) => s.db.batch(stmts) };
}

async function boot(kv: KVNamespace) {
  sq = makeSqliteD1();
  resetDatabaseInit();
  await initializeDatabase({ DB: dbOf(sq) } as unknown as Env);
  setDbReady(true);
  return makeTestEnv(dbOf(sq) as any, { OAUTH_KV: kv });
}

describe("config single-read (GET /config one route KV read, one snapshot)", () => {
  it("route reads the override blob once and config/overrides agree", async () => {
    const inner = makeMemoryKV();
    let configReads = 0;
    let shifting = false;
    const kv = {
      ...inner,
      get: async (key: any, type?: any) => {
        if (key === CONFIG_KEY) {
          configReads++;
          // Every read sees a newer blob (PATCHes landing between
          // reads): one response must still be one snapshot.
          if (shifting) return JSON.stringify({ RECALL_FULL_MATCHES: configReads });
        }
        return (inner as any).get(key, type);
      },
    } as unknown as KVNamespace;
    await inner.put(CONFIG_KEY, JSON.stringify({ RECALL_FULL_MATCHES: 7 }));
    const env = await boot(kv);

    const warm = await worker.fetch(req("GET", "/config"), env, ctx);
    expect(warm.status).toBe(200);

    configReads = 0;
    shifting = true;
    const res = await worker.fetch(req("GET", "/config"), env, ctx);
    expect(res.status).toBe(200);
    const body = await res.json() as any;
    // Identity + route now share one snapshot read; was 3, then 2.
    expect(configReads).toBe(1);
    expect(body.config.RECALL_FULL_MATCHES).toBe(body.overrides.RECALL_FULL_MATCHES);
    expect(body.defaults.RECALL_FULL_MATCHES).toBe(DEFAULTS.RECALL_FULL_MATCHES);
  });

  it("no overrides still answers defaults with empty overrides", async () => {
    const env = await boot(makeMemoryKV());
    const res = await worker.fetch(req("GET", "/config"), env, ctx);
    expect(res.status).toBe(200);
    const body = await res.json() as any;
    expect(body.overrides).toEqual({});
    expect(body.config.RECALL_FULL_MATCHES).toBe(DEFAULTS.RECALL_FULL_MATCHES);
  });
});
