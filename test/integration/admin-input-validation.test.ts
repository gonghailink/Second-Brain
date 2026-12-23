/**
 * Admin team/review write input validation (registry:
 * docs/firewall-registry/README.md).
 *
 * The admin team-management faces (members create/token/suspend/
 * default-share/remove, me/default-share, workspaces/rename,
 * profile) and the review-action faces in admin.ts (stale/keep,
 * loops/resolve, due/snooze, due/clear, patterns/resolve) typed
 * their bodies as strings but never checked at runtime: a numeric
 * id/name hit `.trim()` and crashed 500, a null/array/string body
 * crashed on field access, and a non-boolean `suspended` silently
 * suspended. Graph/review faces were sealed in an earlier batch;
 * these sibling entry-write faces were left. Bad params must 400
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

describe("admin team/review write input validation", () => {
  it("garbage admin bodies 400 with zero config reads and no brake burn, legit still works", async () => {
    const bad: Array<[string, unknown]> = [
      ["/team/members", { name: 123 }],
      ["/team/members", null],
      ["/team/members", { name: "Ok Name", email: 123 }],
      ["/team/members/token", { id: 123 }],
      ["/team/members/token", null],
      ["/team/members/suspend", { id: 123 }],
      ["/team/members/suspend", { id: "usr-x", suspended: "false" }],
      ["/team/members/default-share", { id: 123, default: "personal" }],
      ["/team/me/default-share", null],
      ["/team/members/remove", { id: 123 }],
      ["/team/workspaces/rename", { id: 123, name: "Team" }],
      ["/team/workspaces/rename", { name: 123 }],
      ["/team/profile", { id: 123 }],
      ["/team/profile", { name: 123 }],
      ["/team/profile", { email: 123 }],
      ["/stale/keep", { id: 123 }],
      ["/stale/keep", null],
      ["/loops/resolve", { id: 123, action: "done" }],
      ["/due/snooze", { id: "x", until: 123 }],
      ["/due/clear", { id: 123 }],
      ["/patterns/resolve", { id: 123 }],
      ["/patterns/resolve", null],
    ];
    // 10 rounds x 22 bodies = 220 calls, past the 120/min
    // entry-write bucket: if garbage counted, this would 429.
    for (let round = 0; round < 10; round++) {
      for (const [path, body] of bad) {
        expect((await call(path, body)).status, `${path} ${JSON.stringify(body)}`).toBe(400);
      }
    }
    expect(configGets).toBe(0);

    const created = await call("/team/members", { name: "Legit Member" });
    expect(created.status).toBe(201);
    expect((await call("/team/me/default-share", { default: "personal" })).status).toBe(200);
    expect((await call("/team/profile", { name: "Owner Renamed" })).status).toBe(200);
  }, 120_000);
});
