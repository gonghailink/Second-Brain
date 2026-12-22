/**
 * Integration batch brake (registry: docs/firewall-registry/README.md).
 *
 * The admin integration actions are bounded batches the caller loops:
 * sync fetches from the provider and mirrors (embedding + D1/KV
 * writes) 5-10 items a call, move walks 10 mirrored entries with
 * D1 + Vectorize re-stamps, disconnect purge trashes a 200-id page,
 * and connect validates a token against the provider API and saves
 * the KV record. The admin batch-AI faces and the push/announce
 * triggers were braked for exactly this shape (external fetch plus
 * writes per call); these were left, so one admin token or a runaway
 * drain script loops provider fetches, embedding and KV/D1 writes
 * at reconnect rate. Legitimate drains are latency-bound by their
 * own batch, so a shared 10/min leaves ample room.
 */
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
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
  env = makeTestEnv(undefined, {
    DB: sqlite.db as unknown as Env["DB"],
    OAUTH_KV: makeMemoryKV(),
  });
  await initializeDatabase(env);
  await ensureTenantBootstrap(env);
  vi.stubGlobal("fetch", vi.fn(async (input: any) => {
    const url = typeof input === "string" ? input : input.url;
    if (url.endsWith("/users/me")) {
      return new Response(JSON.stringify({
        object: "user", type: "bot", name: "Second Brain", bot: { workspace_name: "Acme HQ" },
      }), { status: 200 });
    }
    if (url.endsWith("/search")) {
      return new Response(JSON.stringify({ results: [], has_more: false, next_cursor: null }), { status: 200 });
    }
    return new Response("not found", { status: 404 });
  }));
});

afterEach(() => {
  vi.unstubAllGlobals();
  sqlite?.close();
});

describe("integration batch brake", () => {
  it("brakes a looping identity across connect/sync: 429 private no-store no CORS, bad input burns nothing", async () => {
    // Bad input first: missing-token connects must not burn allowance.
    for (let i = 0; i < 15; i++) {
      expect((await call("/integrations/notion/connect", {})).status).toBe(400);
    }

    let deny: Response | undefined;
    let ok = 0;
    for (let i = 0; i < 15; i++) {
      // Rotate actions: the shared bucket must not reset.
      const res = i % 2 === 0
        ? await call("/integrations/notion/connect", { token: "notion-token" })
        : await call("/integrations/notion/sync", {});
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(200);
      ok++;
    }
    expect(deny).toBeDefined();
    expect(ok).toBeLessThanOrEqual(10);
    expect(deny!.headers.get("Cache-Control")).toBe("private, no-store");
    expect(deny!.headers.get("Retry-After")).toBe("60");
    expect(deny!.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });
});
