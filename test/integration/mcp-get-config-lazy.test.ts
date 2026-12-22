/**
 * MCP plain-get config read laziness (registry:
 * docs/firewall-registry/README.md).
 *
 * Plain `get` is deliberately unbraked (single indexed row), but it
 * resolved config from KV on every call just to hand TIMEZONE to
 * validityBracket — which only formats a date for ended/replaced
 * rows. Current and marked-wrong rows never read the timezone, so
 * looping plain get on a current row burned one config KV read per
 * call at reconnect rate with no brake anywhere on that face.
 * Config is now resolved only when the bracket will format a date.
 */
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
let configGets = 0;
const ctx = { waitUntil: (_: Promise<unknown>) => {} } as ExecutionContext;

async function call(name: string, args: Record<string, unknown> = {}) {
  const server = buildMcpServer(env, ctx, identity);
  const [ct, st] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "mcp-get-config-lazy-test", version: "1" });
  await Promise.all([client.connect(ct), server.connect(st)]);
  try {
    const result = await client.callTool({ name, arguments: args });
    return String((result.content as { text?: string }[])[0]?.text ?? "");
  } finally {
    await client.close();
    await server.close();
  }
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
  env = makeTestEnv(undefined, { DB: sqlite.db as unknown as Env["DB"], OAUTH_KV: kv });
  await initializeDatabase(env);
  await ensureTenantBootstrap(env);
  identity = (await resolveIdentityFromToken("test-token", env))!;
});
afterEach(() => sqlite.close());

describe("MCP plain get lazy config read", () => {
  it("current and marked-wrong rows pay zero config KV reads", async () => {
    sqlite.seed({ id: "cur", content: "current text", createdAt: 1000 });
    sqlite.seed({ id: "wrong", content: "wrong text", createdAt: 1000, tags: ["status:deprecated"] });

    configGets = 0;
    const cur = await call("get", { id: "cur" });
    expect(cur).toContain("current text");
    expect(configGets).toBe(0);

    configGets = 0;
    const wrong = await call("get", { id: "wrong" });
    expect(wrong).toContain("[marked wrong]");
    expect(configGets).toBe(0);
  }, 120_000);

  it("ended row still resolves config and renders the bracket", async () => {
    sqlite.seed({ id: "ended", content: "ended text", createdAt: 1000, validUntil: 2000 });

    configGets = 0;
    const text = await call("get", { id: "ended" });
    expect(text).toContain("ended text");
    expect(text).toContain("[ended ");
    expect(configGets).toBeGreaterThanOrEqual(1);
  }, 120_000);
});
