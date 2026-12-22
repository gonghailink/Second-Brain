import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { buildMcpServer } from "../../src/mcp/server";
import { defaultHandler } from "../../src/routes";
import { makeSqliteD1, type SqliteD1 } from "../helpers/sqlite-d1";
import { makeTestEnv, makeMemoryKV } from "../helpers/make-env";
import { req } from "../helpers/make-request";
import { resetDatabaseInit, initializeDatabase } from "../../src/db/init";
import { ensureTenantBootstrap } from "../../src/lib/tenancy";
import { resolveIdentityFromToken, type Identity } from "../../src/lib/identity";
import type { Env } from "../../src/env";

let sqlite: SqliteD1;
let env: Env;
let identity: Identity;
let pending: Promise<unknown>[] = [];
const ctx = { waitUntil: (p: Promise<unknown>) => { pending.push(p); } } as ExecutionContext;

beforeEach(async () => {
  resetDatabaseInit();
  pending = [];
  sqlite = makeSqliteD1();
  env = makeTestEnv(undefined, { DB: sqlite.db as unknown as Env["DB"], OAUTH_KV: makeMemoryKV() });
  await initializeDatabase(env);
  await ensureTenantBootstrap(env);
  identity = (await resolveIdentityFromToken("test-token", env))!;
});
afterEach(async () => { await Promise.all(pending); sqlite?.close(); });

describe("prompt capsule brake", () => {
  it("brakes a looping identity across REST and MCP: arbitrary project ids force cache-miss candidate scans", async () => {
    let limited: Response | null = null;
    let ok = 0;
    for (let i = 0; i < 140; i++) {
      const res = await defaultHandler.fetch(req("GET", `/prompt-capsules/projects/probe-${i}`), env, ctx);
      if (res.status === 429) { limited = res; break; }
      expect(res.status).toBe(200);
      ok++;
    }
    expect(limited).not.toBeNull();
    expect(ok).toBeLessThanOrEqual(120);
    expect(limited!.headers.get("Cache-Control")).toBe("private, no-store");
    expect(limited!.headers.get("Retry-After")).toBe("60");
    expect(limited!.headers.get("Access-Control-Allow-Origin")).toBeNull();

    // Rotating to the MCP face must not reset the allowance.
    const server = buildMcpServer(env, ctx, identity);
    const [ct, st] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "prompt-capsule-brake-test", version: "1" });
    await Promise.all([client.connect(ct), server.connect(st)]);
    try {
      const result = await client.callTool({ name: "get_prompt_capsule", arguments: { kind: "core" } });
      const text = String((result.content as { text?: string }[])[0]?.text ?? "");
      expect(text).toMatch(/rate.?limit/i);
    } finally {
      await client.close();
      await server.close();
    }
  });
});
