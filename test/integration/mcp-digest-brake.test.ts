/**
 * MCP digest brake (registry: docs/firewall-registry/README.md).
 *
 * The MCP digest tool scans the caller's scope behind two
 * leading-wildcard tags LIKE predicates (synthesized + project/tag)
 * before its LIMIT 1 — looping a nonexistent tag visits every scoped
 * entry per call. REST /digest (LLM compression) was braked and the
 * listing scans were braked; this same-shape MCP read was left, so one
 * member token looping it burns D1 reads at reconnect rate. It shares
 * the listing-scan bucket so rotating faces cannot multiply it.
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

describe("MCP digest brake (shares listing-scan bucket)", () => {
  it("bad params do not burn allowance; looping nonexistent tag gets rate-limited", async () => {
    const server = buildMcpServer(env, ctx, identity);
    const [ct, st] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "mcp-digest-brake-test", version: "1" });
    await Promise.all([client.connect(ct), server.connect(st)]);
    try {
      // Bad params (neither project nor tag) rejected before the brake:
      // more of them than the whole allowance must not spend it.
      for (let i = 0; i < 70; i++) {
        const result = await client.callTool({ name: "digest", arguments: {} });
        const text = String((result.content as { text?: string }[])[0]?.text ?? "");
        expect(text).toMatch(/exactly one of project or tag/i);
      }
      let limited = "";
      let ok = 0;
      for (let i = 0; i < 75; i++) {
        const result = await client.callTool({ name: "digest", arguments: { tag: "no-such-tag-xyz" } });
        const text = String((result.content as { text?: string }[])[0]?.text ?? "");
        if (/rate.?limit/i.test(text)) { limited = text; break; }
        ok++;
      }
      expect(limited).not.toBe("");
      expect(ok).toBeLessThanOrEqual(60);
    } finally {
      await client.close();
      await server.close();
    }
  });
});
