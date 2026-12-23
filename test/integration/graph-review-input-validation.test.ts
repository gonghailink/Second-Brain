/**
 * Graph/review action input validation (registry:
 * docs/firewall-registry/README.md).
 *
 * POST /link, /unlink, /decisions/outcome, /standing/stop and
 * /resurface/dismiss typed their bodies as strings but never
 * checked at runtime: a numeric id hit `.trim()` and crashed
 * 500, a null/array/string body crashed on field access. Entry
 * lifecycle writes were sealed last batch; these sibling
 * entry-write faces were left. Bad params must 400 before any
 * paid read or brake burn.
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

describe("graph/review action input validation", () => {
  it("garbage link/unlink/outcome/stop/dismiss bodies 400 with zero config reads and no brake burn, legit still works", async () => {
    const bad: Array<[string, unknown]> = [
      ["/link", { source_id: 123, target_id: "x" }],
      ["/link", null],
      ["/link", { source_id: "a", target_id: "b", type: 123 }],
      ["/unlink", { source_id: "a", target_id: 123 }],
      ["/unlink", ["a", "b"]],
      ["/decisions/outcome", { id: 123, result: "right" }],
      ["/decisions/outcome", null],
      ["/standing/stop", { id: 123 }],
      ["/standing/stop", ["id"]],
      ["/resurface/dismiss", { id: 123 }],
      ["/resurface/dismiss", "just-a-string"],
    ];
    // 15 rounds x 11 bodies = 165 calls, past the 120/min
    // entry-write bucket: if garbage counted, this would 429.
    for (let round = 0; round < 15; round++) {
      for (const [path, body] of bad) {
        expect((await call(path, body)).status).toBe(400);
      }
    }
    expect(configGets).toBe(0);

    const a = await call("/capture", { content: "first legit memory for link validation", source: "api", tags: ["系统"] });
    expect(a.status).toBe(200);
    const { id: idA } = (await a.json()) as { id: string };
    const b = await call("/capture", { content: "second legit memory for link validation", source: "api", tags: ["系统"] });
    expect(b.status).toBe(200);
    const { id: idB } = (await b.json()) as { id: string };
    expect((await call("/link", { source_id: idA, target_id: idB })).status).toBe(200);
    expect((await call("/unlink", { source_id: idA, target_id: idB })).status).toBe(200);
    expect((await call("/resurface/dismiss", { id: idA })).status).toBe(200);
  }, 120_000);
});
