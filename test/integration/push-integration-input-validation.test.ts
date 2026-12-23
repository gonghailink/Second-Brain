/**
 * Push/integration write input validation (registry:
 * docs/firewall-registry/README.md).
 *
 * POST /push/subscribe, /push/unsubscribe and the integration
 * connect/layer faces typed their bodies as strings but never
 * checked at runtime: a numeric endpoint/token hit `.trim()` and
 * crashed 500, a null/array/string body crashed on field access.
 * Sibling write faces (capture/entries/graph/admin/config) were
 * sealed in earlier batches; these were left. Bad params must 400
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

describe("push/integration write input validation", () => {
  it("garbage bodies 400 with zero config reads and no brake burn, legit still works", async () => {
    const bad: Array<[string, unknown]> = [
      ["/push/subscribe", null],
      ["/push/subscribe", []],
      ["/push/subscribe", "x"],
      ["/push/subscribe", { subscription: null }],
      ["/push/subscribe", { subscription: { endpoint: 123, keys: { p256dh: "a", auth: "b" } } }],
      ["/push/unsubscribe", null],
      ["/push/unsubscribe", { endpoint: 123 }],
      ["/push/unsubscribe", []],
      ["/integrations/notion/connect", null],
      ["/integrations/notion/connect", { token: 123 }],
      ["/integrations/notion/connect", []],
      ["/integrations/notion/layer", null],
      ["/integrations/notion/layer", []],
    ];
    // Integration garbage counts as a per-IP miss by design
    // (same as missing token), so those faces run once; push
    // garbage must burn nothing: 15 rounds x 8 bodies = 120
    // calls at the entry-write bucket edge, never 429.
    for (const [path, body] of bad.filter(([path]) => path.startsWith("/integrations"))) {
      expect((await call(path, body)).status, `${path} ${JSON.stringify(body)}`).toBe(400);
    }
    for (let round = 0; round < 15; round++) {
      for (const [path, body] of bad.filter(([path]) => path.startsWith("/push"))) {
        expect((await call(path, body)).status, `${path} ${JSON.stringify(body)}`).toBe(400);
      }
    }
    expect(configGets).toBe(0);

    const sub = await call("/push/subscribe", {
      subscription: {
        endpoint: "https://push.example.com/sub/abc",
        keys: { p256dh: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM", auth: "tBHItJI5svbpez7KI4CCXg" },
      },
    });
    expect(sub.status).toBe(200);
    expect((await call("/push/unsubscribe", { endpoint: "https://push.example.com/sub/abc" })).status).toBe(200);
  }, 120_000);
});
