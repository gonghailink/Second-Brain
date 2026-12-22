/**
 * Project-list brake (registry: docs/firewall-registry/README.md).
 *
 * GET /projects?counts=1 was braked for its 5,000-row tally scan,
 * but the plain list faces were left: GET /projects without counts
 * and the MCP `list_projects` tool both run listProjects with no
 * LIMIT, reading back every project row in scope (name, description,
 * aliases) per call. Project rows are member-creatable, so a large
 * scope makes each call cost its whole project count in D1 rows
 * read — the survival line — and one token looping either face (or
 * rotating REST/MCP/counts) was unbounded. The plain faces now ride
 * the project-counts bucket so rotating cannot multiply it.
 */
import { describe, it, expect, afterEach } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import worker from "../../src/index";
import { buildMcpServer } from "../../src/mcp/server";
import { makeSqliteD1, type SqliteD1 } from "../helpers/sqlite-d1";
import { makeTestEnv, makeMemoryKV } from "../helpers/make-env";
import { req } from "../helpers/make-request";
import { initializeDatabase, resetDatabaseInit } from "../../src/db/init";
import { setDbReady } from "../../src/runtime/state";
import { ensureTenantBootstrap } from "../../src/lib/tenancy";
import { resolveIdentityByUserId, type Identity } from "../../src/lib/identity";
import type { Env } from "../../src/env";

const ctx = { waitUntil: (_: Promise<unknown>) => {} } as any;

let sq: SqliteD1 | null = null;
afterEach(() => { sq?.close(); sq = null; setDbReady(false); });

function dbOf(s: SqliteD1) {
  return { prepare: (sql: string) => s.db.prepare(sql), exec: (sql: string) => s.db.exec(sql), batch: (stmts: any[]) => s.db.batch(stmts) };
}

async function mcpListProjects(env: Env, user: Identity) {
  const server = buildMcpServer(env, ctx, user);
  const [ct, st] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "t", version: "1" });
  await Promise.all([client.connect(ct), server.connect(st)]);
  try {
    const r = await client.callTool({ name: "list_projects", arguments: {} });
    return String((r.content as { text?: string }[])[0]?.text ?? "");
  } finally { await client.close(); }
}

describe("project-list brake (plain /projects + MCP list_projects, counts bucket)", () => {
  it("unauthenticated/bad params burn nothing; looping plain /projects gets 429 and counts/MCP share the bucket", async () => {
    sq = makeSqliteD1();
    resetDatabaseInit();
    await initializeDatabase({ DB: dbOf(sq) } as unknown as Env);
    setDbReady(true);
    const env = makeTestEnv(dbOf(sq) as any, { OAUTH_KV: makeMemoryKV() });
    const roots = await ensureTenantBootstrap(env);
    const owner = (await resolveIdentityByUserId(env, roots.ownerUserId))!;

    for (let i = 0; i < 70; i++) {
      const res = await worker.fetch(
        new Request("http://localhost/projects", { headers: { "cf-connecting-ip": `203.0.113.${i + 1}` } }),
        env, ctx,
      );
      expect(res.status).toBe(401);
    }
    for (let i = 0; i < 70; i++) {
      const res = await worker.fetch(req("GET", "/projects?workspace=bogus"), env, ctx);
      expect(res.status).toBe(400);
    }

    let deny: Response | undefined;
    let ok = 0;
    for (let i = 0; i < 75; i++) {
      const res = await worker.fetch(req("GET", "/projects"), env, ctx);
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(200);
      ok++;
    }
    expect(deny, "plain /projects loop never braked").toBeDefined();
    expect(ok).toBeLessThanOrEqual(60);
    expect(deny!.headers.get("Cache-Control")).toBe("private, no-store");
    expect(deny!.headers.get("Retry-After")).toBe("60");
    expect(deny!.headers.get("Access-Control-Allow-Origin")).toBeNull();

    expect((await worker.fetch(req("GET", "/projects?counts=1"), env, ctx)).status).toBe(429);
    expect(await mcpListProjects(env, owner)).toContain("Rate limited");
  });
});
