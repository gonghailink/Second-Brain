/**
 * Brake-spent config-read precheck (registry: docs/firewall-registry/README.md).
 *
 * REST capture/append/update, REST recall and MCP remember/append/
 * update/recall check their expensive-read brake only after parameter
 * validation — but validation itself pays resolveConfig KV reads
 * (capture pays two or three: validity timezone, write-context org
 * default, optional when timezone; recall pays one). Once the bucket
 * is spent, looping a valid request still burns those KV reads per
 * call ahead of the brake that refuses it, so the brake bounds the
 * write/search but not the config reads in front of it.
 *
 * Peek the bucket right after identity resolution, before body and
 * config work: spent means 429 with zero config KV reads. The peek
 * counts nothing, so bad input while the bucket is unspent still
 * burns no allowance; while spent, even bad input waits the window
 * (same calibre as the MCP internal-token precheck).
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

function post(path: string, token: string | null, body: unknown): Promise<Response> {
  return worker.fetch(
    new Request(`http://localhost${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    }),
    env,
    ctx,
  );
}

function get(path: string): Promise<Response> {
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
  env = makeTestEnv(undefined, {
    DB: sqlite.db as unknown as Env["DB"],
    OAUTH_KV: kv,
  });
  await initializeDatabase(env);
  await ensureTenantBootstrap(env);
});

afterEach(() => {
  sqlite?.close();
});

describe("brake-spent config-read precheck", () => {
  it("entry-write bucket spent: capture/append/update 429 with zero config KV reads", async () => {
    // Bad input burns nothing while the bucket is unspent.
    for (let i = 0; i < 10; i++) {
      expect((await post("/capture", ADMIN, { content: "x", valid_until: "not-a-date" })).status).toBe(400);
    }
    const cap = await post("/capture", ADMIN, { content: "precheck probe entry" });
    expect(cap.status).toBe(200);
    const id = (await cap.json() as any).id as string;
    expect(id).toBeTruthy();

    // Spend the rest of the shared 120/min entry-write bucket.
    for (let i = 0; i < 119; i++) {
      const res = await post("/update", ADMIN, { id, valid_from: i % 2 ? "2020" : "2021" });
      expect(res.status).toBe(200);
    }

    for (const [path, body] of [
      ["/capture", { content: "one too many" }],
      ["/append", { id, addition: "one too many" }],
      ["/update", { id, content: "one too many" }],
    ] as const) {
      configGets = 0;
      const res = await post(path, ADMIN, body);
      expect(res.status).toBe(429);
      expect(configGets).toBe(0);
      expect(res.headers.get("cache-control")).toContain("private");
      expect(res.headers.get("cache-control")).toContain("no-store");
      expect(res.headers.get("retry-after")).toBe("60");
      expect(res.headers.get("access-control-allow-origin")).toBeNull();
    }

    // Unauthenticated still 401, never the brake's 429.
    expect((await post("/capture", null, { content: "x" })).status).toBe(401);
  }, 120_000);

  it("recall bucket spent: GET /recall 429 with zero config KV reads", async () => {
    let deny: Response | undefined;
    for (let i = 0; i < 70; i++) {
      const res = await get("/recall?query=loop");
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(200);
    }
    expect(deny).toBeDefined();

    configGets = 0;
    const res = await get("/recall?query=loop");
    expect(res.status).toBe(429);
    expect(configGets).toBe(0);
    expect(res.headers.get("cache-control")).toContain("private");
    expect(res.headers.get("cache-control")).toContain("no-store");
    expect(res.headers.get("retry-after")).toBe("60");
    expect(res.headers.get("access-control-allow-origin")).toBeNull();
  }, 120_000);
});
