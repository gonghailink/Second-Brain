import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { buildMcpServer } from "../../src/mcp/server";
import { makeSqliteD1, type SqliteD1 } from "../helpers/sqlite-d1";
import { makeTestEnv, makeMemoryKV } from "../helpers/make-env";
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

describe("MCP brief brake", () => {
  it("brakes a looping identity: brief is a once-per-session multi-query read", async () => {
    const server = buildMcpServer(env, ctx, identity);
    const [ct, st] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "mcp-brief-brake-test", version: "1" });
    await Promise.all([client.connect(ct), server.connect(st)]);
    try {
      let limited = "";
      let ok = 0;
      for (let i = 0; i < 40; i++) {
        const result = await client.callTool({ name: "brief", arguments: {} });
        const text = String((result.content as { text?: string }[])[0]?.text ?? "");
        if (/rate.?limit/i.test(text)) { limited = text; break; }
        ok++;
      }
      expect(limited).not.toBe("");
      expect(ok).toBeLessThanOrEqual(30);
    } finally {
      await client.close();
      await server.close();
    }
  });
});
