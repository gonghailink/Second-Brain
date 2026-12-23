/**
 * Recall as_of validation (registry: docs/firewall-registry/README.md).
 *
 * GET /recall validated ?as_of= only after the project registry read
 * and a resolveConfig KV read, and the refusal returned before the
 * recall brake was ever counted — looping a garbage (or far-future)
 * as_of burned a config KV read per call unbounded, the bucket never
 * spending. The kind face was sealed for the same shape; as_of was
 * left. A shape-invalid or definitely-future as_of must 400 before
 * any paid read and burn no allowance; the as_of+after/before
 * conflict is likewise cheap and moves ahead of the paid reads.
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

describe("GET /recall as_of validation", () => {
  it("garbage and far-future as_of are 400, pay zero config KV reads, burn no brake", async () => {
    configGets = 0;
    for (let i = 0; i < 70; i++) {
      const res = await call("/recall?query=hello&as_of=not-a-date&synthesize=0");
      expect(res.status).toBe(400);
    }
    for (let i = 0; i < 70; i++) {
      const res = await call("/recall?query=hello&as_of=2999-01-01&synthesize=0");
      expect(res.status).toBe(400);
    }
    // Conflict with after/before is refused just as cheaply.
    const conflict = await call("/recall?query=hello&as_of=2020-01-01&after=1&synthesize=0");
    expect(conflict.status).toBe(400);
    expect(configGets).toBe(0);
    // The recall bucket (60/min) is untouched: a valid call answers.
    const ok = await call("/recall?query=hello&as_of=2020-01-01&synthesize=0");
    expect(ok.status).toBe(200);
  });
});
