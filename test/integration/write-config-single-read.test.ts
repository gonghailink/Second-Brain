/**
 * Entry-write config single-read (registry:
 * docs/firewall-registry/README.md).
 *
 * The entry-write faces resolved the same config blob from KV
 * several times per call: REST /capture paid the validity timezone
 * read even with no valid_from/valid_until, the write-context
 * org-default read, and captureEntry's own internal read (three
 * KV reads for a plain capture, four with a when); MCP remember
 * paid the same three. REST append/update paid the write-context
 * read plus their own cfg read (three with validity), and MCP
 * append/update paid the when/validity read plus their own.
 * Looping at the entry-write brake limit multiplied KV reads
 * 2-4x for one identical blob. Each face now resolves config
 * once per call, lazily, and threads it through.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import worker from "../../src/index";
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

function post(path: string, body: unknown): Promise<Response> {
  return worker.fetch(
    new Request(`http://localhost${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer test-token" },
      body: JSON.stringify(body),
    }),
    env,
    ctx,
  );
}

async function call(name: string, args: Record<string, unknown> = {}) {
  const server = buildMcpServer(env, ctx, identity);
  const [ct, st] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "write-config-single-read-test", version: "1" });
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
  configGets = 0;
});
afterEach(() => sqlite.close());

describe("entry-write config single-read", () => {
  it("REST capture pays one config KV read, plain and with when+validity", async () => {
    configGets = 0;
    const plain = await post("/capture", { content: "plain capture single read" });
    expect(plain.status).toBe(200);
    expect(configGets).toBe(1);

    configGets = 0;
    const dated = await post("/capture", {
      content: "dated capture single read",
      when: "2027-01-15",
      valid_from: "2026-01-01",
    });
    expect(dated.status).toBe(200);
    expect(configGets).toBe(1);
  }, 120_000);

  it("MCP remember pays one config KV read", async () => {
    configGets = 0;
    const text = await call("remember", { content: "mcp remember single read" });
    expect(text).toContain("Stored");
    expect(configGets).toBe(1);
  }, 120_000);

  it("REST append and update pay one config KV read each", async () => {
    sqlite.seed({ id: "seed1", content: "seed one text", createdAt: 1000 });

    configGets = 0;
    const appended = await post("/append", { id: "seed1", addition: "more text here" });
    expect(appended.status).toBe(200);
    expect(configGets).toBe(1);

    configGets = 0;
    const updated = await post("/update", {
      id: "seed1",
      content: "seed one rewritten",
      valid_until: "2025-06-01",
    });
    expect(updated.status).toBe(200);
    expect(configGets).toBe(1);
  }, 120_000);

  it("MCP append with when and update with validity pay one config KV read each", async () => {
    sqlite.seed({ id: "seed2", content: "seed two text", createdAt: 1000 });

    configGets = 0;
    const appended = await call("append", { id: "seed2", addition: "extra line", when: "2027-02-01" });
    expect(appended).toContain("Appended");
    expect(configGets).toBe(1);

    configGets = 0;
    const updated = await call("update", {
      id: "seed2",
      content: "seed two rewritten",
      valid_until: "2025-07-01",
    });
    expect(updated).toContain("Updated");
    expect(configGets).toBe(1);
  }, 120_000);
});
