/**
 * Admin-handler config read laziness (registry:
 * docs/firewall-registry/README.md).
 *
 * handleAdminRoutes resolved config from KV as its very first line —
 * before path matching, before auth, before every brake — yet only
 * six of its thirty-four faces ever read the result (team/me,
 * team/me/default-share, stats, vectorize/classify/insights-dry-run). The handler sits in the middle of
 * the route chain, so every request no earlier handler claimed paid
 * one config KV read on its way through: unknown paths (unauthenticated
 * loop burns KV reads at reconnect rate, no brake anywhere on that
 * face), unauthenticated probes of admin faces, and brake-spent
 * team-directory/team-me calls the brake was supposed to refuse
 * before any read. Config is now resolved lazily, only by the faces
 * that use it, after their auth and brake checks.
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

function req(method: string, path: string, token: string | null, body?: unknown): Promise<Response> {
  return worker.fetch(
    new Request(`http://localhost${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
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

describe("admin handler lazy config read", () => {
  it("faces that use config still resolve it (team/me, default-share)", async () => {
    configGets = 0;
    const me = await req("GET", "/team/me", ADMIN);
    expect(me.status).toBe(200);
    expect((await me.json() as any).profile.orgDefault).toBe("personal");
    expect(configGets).toBeGreaterThanOrEqual(1);

    configGets = 0;
    const share = await req("POST", "/team/me/default-share", ADMIN, { default: "inherit" });
    expect(share.status).toBe(200);
    expect((await share.json() as any).orgDefault).toBe("personal");
    expect(configGets).toBeGreaterThanOrEqual(1);
  }, 120_000);

  it("unknown path, unauthenticated probe and brake-spent team/me pay zero config KV reads", async () => {
    configGets = 0;
    const unknown = await req("GET", "/no-such-face", null);
    expect(unknown.status).toBe(404);
    expect(configGets).toBe(0);

    configGets = 0;
    const unauth = await req("GET", "/team/roster", null);
    expect(unauth.status).toBe(401);
    expect(configGets).toBe(0);

    let deny: Response | undefined;
    for (let i = 0; i < 70; i++) {
      const res = await req("GET", "/team/me", ADMIN);
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(200);
    }
    expect(deny).toBeDefined();

    configGets = 0;
    const spent = await req("GET", "/team/me", ADMIN);
    expect(spent.status).toBe(429);
    expect(configGets).toBe(0);
    expect(spent.headers.get("cache-control")).toContain("private");
    expect(spent.headers.get("cache-control")).toContain("no-store");
    expect(spent.headers.get("access-control-allow-origin")).toBeNull();
  }, 120_000);
});
