/**
 * Entry-write brake (registry: docs/firewall-registry/README.md).
 *
 * The scan/inference faces were braked one by one, but the entry
 * write faces (REST POST /capture, /append, /update and MCP
 * remember/append/update) had no brake at all: every call embeds
 * the content, schedules classify+edge-inference model calls, and
 * writes D1 rows against the 100k/day free allowance. One member
 * token looping captures burns embedding/LLM quota and D1 writes
 * at reconnect rate, from as many IPs as it likes.
 *
 * They share one bucket at 120/min per identity (agent write
 * bursts get ample room) so rotating faces cannot multiply it.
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

function capture(token: string | null, content: string): Promise<Response> {
  return worker.fetch(
    new Request("http://localhost/capture", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ content }),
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

describe("entry-write brake", () => {
  it("brakes a looping identity at 120/min: 429 private no-store no CORS, unauthenticated/bad burns nothing", async () => {
    for (let i = 0; i < 10; i++) {
      expect((await capture(null, `unauth ${i}`)).status).toBe(401);
    }
    for (let i = 0; i < 10; i++) {
      expect((await capture(ADMIN, "   ")).status).toBe(400);
    }

    let deny: Response | undefined;
    let ok = 0;
    for (let i = 0; i < 140; i++) {
      const res = await capture(ADMIN, `brake probe entry ${i}`);
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(200);
      ok++;
    }
    expect(ok).toBe(120);
    expect(deny).toBeDefined();
    expect(deny!.headers.get("cache-control")).toContain("private");
    expect(deny!.headers.get("cache-control")).toContain("no-store");
    expect(deny!.headers.get("retry-after")).toBe("60");
    expect(deny!.headers.get("access-control-allow-origin")).toBeNull();
  }, 120_000);
});
