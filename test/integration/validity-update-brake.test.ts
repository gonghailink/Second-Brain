/**
 * Validity-only update brake (registry: docs/firewall-registry/README.md).
 *
 * POST /update and MCP update brake the content path on the
 * entry-write bucket, but the validity-only branch (no content,
 * valid_from/valid_until only) returned before that check and
 * wrote D1 rows (entry update + event + propagation) with no
 * brake at all. One member token alternating two valid_until
 * dates loops real writes at reconnect rate against the
 * 100k/day free allowance.
 *
 * The branch now rides the same entry-write bucket (120/min per
 * identity), checked after target/permission validation so bad
 * input and non-owner probes burn nothing.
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

describe("validity-only update brake", () => {
  it("brakes alternating valid_until writes on the entry-write bucket: 429 private no-store no CORS", async () => {
    const cap = await post("/capture", ADMIN, { content: "validity brake probe entry" });
    expect(cap.status).toBe(200);
    const id = (await cap.json() as any).id as string;
    expect(id).toBeTruthy();

    // Bad input burns nothing.
    for (let i = 0; i < 10; i++) {
      expect((await post("/update", ADMIN, { id, valid_until: "not-a-date" })).status).toBe(400);
    }
    for (let i = 0; i < 10; i++) {
      expect((await post("/update", null, { id, valid_until: "2020" })).status).toBe(401);
    }

    let deny: Response | undefined;
    let ok = 0;
    for (let i = 0; i < 140; i++) {
      const res = await post("/update", ADMIN, { id, valid_from: i % 2 ? "2020" : "2021" });
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(200);
      ok++;
    }
    // One capture already spent one unit of the shared 120/min bucket.
    expect(ok).toBe(119);
    expect(deny).toBeDefined();
    expect(deny!.headers.get("cache-control")).toContain("private");
    expect(deny!.headers.get("cache-control")).toContain("no-store");
    expect(deny!.headers.get("retry-after")).toBe("60");
    expect(deny!.headers.get("access-control-allow-origin")).toBeNull();
  }, 120_000);
});
