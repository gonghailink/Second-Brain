/**
 * Capture write input validation (registry: docs/firewall-registry/README.md).
 *
 * POST /capture, /append and /update typed their bodies as strings
 * but never checked at runtime: a numeric content/id/addition hit
 * `.trim()` and crashed 500, a null/array body crashed on field
 * access, and a numeric capture `source` sailed past validation
 * into the config read, the entry-write brake and captureEntry.
 * Bad params must 400 before any paid read or brake burn — the
 * calibre sibling faces already keep (chat body, project writes).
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

describe("capture write input validation", () => {
  it("garbage capture/append/update bodies 400 with zero config reads and no brake burn, legit still works", async () => {
    const bad: Array<[string, unknown]> = [
      ["/capture", { content: 123 }],
      ["/capture", { content: "real note", source: 123 }],
      ["/capture", null],
      ["/capture", ["content"]],
      ["/append", { id: 123, addition: "more" }],
      ["/append", { id: "some-id", addition: 123 }],
      ["/append", null],
      ["/update", { id: 123, content: "new" }],
      ["/update", { id: "some-id", content: 123 }],
      ["/update", "just-a-string"],
    ];
    // 15 rounds x 10 bodies = 150 calls, past the 120/min
    // entry-write bucket: if garbage counted, this would 429.
    for (let round = 0; round < 15; round++) {
      for (const [path, body] of bad) {
        expect((await call(path, body)).status).toBe(400);
      }
    }
    expect(configGets).toBe(0);

    const captured = await call("/capture", { content: "a legit memory about validation", source: "api", tags: ["系统"] });
    expect(captured.status).toBe(200);
    const { id } = (await captured.json()) as { id: string };
    expect(id).toBeTruthy();
    expect((await call("/append", { id, addition: "appended legitimately" })).status).toBe(200);
    expect((await call("/update", { id, content: "rewritten legitimately" })).status).toBe(200);
  }, 120_000);
});
