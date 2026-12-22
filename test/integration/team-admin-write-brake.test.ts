/**
 * Team-admin write brake (registry: docs/firewall-registry/README.md).
 *
 * Entry, lifecycle, mutation, review-action and registry writes were
 * braked, but the team administration write faces were left:
 * POST /team/members, /team/members/token, /team/members/suspend,
 * /team/members/default-share, /team/me/default-share,
 * /team/members/remove, /team/workspaces/rename and /team/profile.
 * Each writes D1 rows (member/workspace rows plus an audit event;
 * remove also deletes a personal workspace and its entries) —
 * D1 writes against the 100k/day free allowance. One admin/member
 * token looping fresh members or profile renames burns it at
 * reconnect rate. They share the entry-write bucket (120/min per
 * identity) so rotating faces cannot multiply it.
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

function req(method: string, path: string, token: string | null, body?: unknown): Promise<Response> {
  return worker.fetch(
    new Request(`http://localhost${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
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

describe("team-admin write brake", () => {
  it("brakes a profile-rename loop on the shared entry-write bucket, sibling faces share it: 429 private no-store no CORS, unauthenticated/bad burns nothing", async () => {
    for (let i = 0; i < 10; i++) {
      expect((await req("POST", "/team/profile", null, { name: `probe ${i}` })).status).toBe(401);
    }
    for (let i = 0; i < 10; i++) {
      expect((await req("POST", "/team/members/token", ADMIN, {})).status).toBe(400);
      expect((await req("POST", "/team/me/default-share", ADMIN, { default: "bogus" })).status).toBe(400);
    }

    let deny: Response | undefined;
    let ok = 0;
    for (let i = 0; i < 140; i++) {
      const r = await req("POST", "/team/profile", ADMIN, { name: `brake probe ${i}` });
      if (r.status === 429) { deny = r; break; }
      expect(r.status).toBe(200);
      ok++;
    }
    expect(deny).toBeDefined();
    expect(ok).toBeLessThanOrEqual(120);
    expect(deny!.headers.get("cache-control")).toContain("private");
    expect(deny!.headers.get("cache-control")).toContain("no-store");
    expect(deny!.headers.get("retry-after")).toBe("60");
    expect(deny!.headers.get("access-control-allow-origin")).toBeNull();

    // Same bucket: every sibling team-admin write face is denied too,
    // rotating faces does not multiply the allowance.
    expect((await req("POST", "/team/members", ADMIN, { name: "brake sibling" })).status).toBe(429);
    expect((await req("POST", "/team/members/token", ADMIN, { id: "usr-probe" })).status).toBe(429);
    expect((await req("POST", "/team/members/suspend", ADMIN, { id: "usr-probe" })).status).toBe(429);
    expect((await req("POST", "/team/members/default-share", ADMIN, { id: "usr-probe", default: "personal" })).status).toBe(429);
    expect((await req("POST", "/team/me/default-share", ADMIN, { default: "personal" })).status).toBe(429);
    expect((await req("POST", "/team/members/remove", ADMIN, { id: "usr-probe" })).status).toBe(429);
    expect((await req("POST", "/team/workspaces/rename", ADMIN, { name: "brake" })).status).toBe(429);
  }, 120_000);
});
