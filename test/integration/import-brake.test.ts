/**
 * Import brake (registry: docs/firewall-registry/README.md).
 *
 * POST /import is GET /export's twin: export was braked at 10/min
 * because one call dumps the whole readable brain, but import had
 * no brake at all — every call re-parses and re-sorts the whole
 * resent file (body cap 32MiB) and inserts a page of up to 1,000
 * entries plus edge/project pages, each row a D1 write against the
 * 100k/day free allowance (the survival line). One member token
 * looping fresh-id pages at limit=1000 burns that allowance in
 * dozens of calls, from as many IPs as it likes.
 *
 * The brake is weighted by page size so the documented dashboard
 * restore keeps working: the default 40-row page costs 1 unit and
 * the bucket holds 150 units/min (a 5,000-entry restore is ~125
 * sequential default pages), while a limit=1000 page costs 25
 * units, bounding a loop to ~6,000 imported rows/min/identity.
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

function call(path: string, token: string | null): Promise<Response> {
  return worker.fetch(
    new Request(`http://localhost${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ entries: [] }),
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

describe("import brake", () => {
  it("brakes a looping identity weighted by page size: 429 private no-store no CORS, unauthenticated burns nothing", async () => {
    // Unauthenticated calls are refused before the brake and burn
    // no allowance.
    for (let i = 0; i < 10; i++) {
      expect((await call("/import?limit=1000", null)).status).toBe(401);
    }

    // Max-size pages cost 25 units against a 150-unit bucket:
    // six pass, the seventh is braked.
    let deny: Response | undefined;
    let ok = 0;
    for (let i = 0; i < 10; i++) {
      const res = await call("/import?limit=1000", ADMIN);
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(200);
      ok++;
    }
    expect(deny).toBeDefined();
    expect(ok).toBe(6);
    expect(deny!.headers.get("Cache-Control")).toBe("private, no-store");
    expect(deny!.headers.get("Retry-After")).toBe("60");
    expect(deny!.headers.get("Access-Control-Allow-Origin")).toBeNull();

    // Rotating down to a default-size page does not reset the
    // spent bucket.
    expect((await call("/import", ADMIN)).status).toBe(429);
  });
});
