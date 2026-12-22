/**
 * Entry-lifecycle brake (registry: docs/firewall-registry/README.md).
 *
 * Capture/append/update were braked, but the lifecycle write faces
 * (REST POST /forget, /restore, /undo, /undo/group and MCP
 * forget/undo) were left: restore/undo re-embed the full content,
 * forget deletes vectors and writes trash/audit rows, undo/group
 * reverts a page of five per call — all D1 writes against the
 * 100k/day free allowance. One member token looping forget+restore
 * on one entry burns embedding quota and D1 writes at reconnect
 * rate. They share the entry-write bucket (120/min per identity;
 * undo/group charged its page of five) so rotating faces cannot
 * multiply it.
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

beforeEach(async () => {
  resetDatabaseInit();
  sqlite = makeSqliteD1();
  env = makeTestEnv(undefined, {
    DB: sqlite.db as unknown as Env["DB"],
    OAUTH_KV: makeMemoryKV(),
  });
  await initializeDatabase(env);
  await ensureTenantBootstrap(env);
});

afterEach(() => {
  sqlite?.close();
});

describe("entry-lifecycle brake", () => {
  it("brakes a forget/restore loop on the shared entry-write bucket: 429 private no-store no CORS, unauthenticated/bad burns nothing", async () => {
    const cap = await post("/capture", ADMIN, { content: "lifecycle brake probe entry" });
    expect(cap.status).toBe(200);
    const id = ((await cap.json()) as any).id as string;
    expect(id).toBeTruthy();

    for (let i = 0; i < 10; i++) {
      expect((await post("/forget", null, { id })).status).toBe(401);
    }
    for (let i = 0; i < 10; i++) {
      expect((await post("/forget", ADMIN, {})).status).toBe(400);
    }

    // Capture charged 1 of 120; each forget+restore pair charges 2,
    // so the loop must be denied within 60 pairs.
    let deny: Response | undefined;
    let pairs = 0;
    for (let i = 0; i < 70; i++) {
      const f = await post("/forget", ADMIN, { id });
      if (f.status === 429) { deny = f; break; }
      expect(f.status).toBe(200);
      const r = await post("/restore", ADMIN, { id });
      if (r.status === 429) { deny = r; break; }
      expect(r.status).toBe(200);
      pairs++;
    }
    expect(deny).toBeDefined();
    expect(pairs).toBeLessThanOrEqual(60);
    expect(deny!.headers.get("cache-control")).toContain("private");
    expect(deny!.headers.get("cache-control")).toContain("no-store");
    expect(deny!.headers.get("retry-after")).toBe("60");
    expect(deny!.headers.get("access-control-allow-origin")).toBeNull();
  }, 120_000);
});
