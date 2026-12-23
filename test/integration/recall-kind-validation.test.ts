/**
 * Recall kind validation (registry: docs/firewall-registry/README.md).
 *
 * GET /recall took ?kind= unvalidated: the MCP recall tool's schema
 * is an enum (episodic/semantic), but the REST twin silently
 * dropped an unknown kind to undefined and ran the full recall —
 * brake allowance, a config KV read, query embedding, search and
 * LLM synthesis — returning unfiltered results for a garbage
 * parameter. Looping a garbage kind therefore burned the recall
 * bucket and inference quota for a no-work answer — bad params
 * must burn nothing, the calibre every sibling face already keeps
 * (connections ?type=, decisions ?state=, loops ?direction=).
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

function call(path: string): Promise<Response> {
  return worker.fetch(
    new Request(`http://localhost${path}`, {
      headers: { Authorization: `Bearer ${ADMIN}` },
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

describe("GET /recall kind validation", () => {
  it("unknown kind is 400, pays zero config KV reads, and burns no brake allowance", async () => {
    configGets = 0;
    for (let i = 0; i < 70; i++) {
      const res = await call("/recall?query=hello&kind=not_a_real_kind&synthesize=0");
      expect(res.status).toBe(400);
    }
    expect(configGets).toBe(0);
    // The recall bucket (60/min) is untouched: a valid call still
    // answers instead of 429.
    const ok = await call("/recall?query=hello&kind=semantic&synthesize=0");
    expect(ok.status).toBe(200);
  }, 120_000);

  it("valid kind still resolves config and answers", async () => {
    configGets = 0;
    const res = await call("/recall?query=hello&kind=episodic&synthesize=0");
    expect(res.status).toBe(200);
    expect(configGets).toBeGreaterThanOrEqual(1);
  }, 120_000);
});
