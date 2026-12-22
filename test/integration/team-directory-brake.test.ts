/**
 * Team-directory brake (registry: docs/firewall-registry/README.md).
 *
 * The team directory reads were left unbraked: GET /team/members
 * (admin) runs a correlated COUNT over every member's personal
 * entries with no LIMIT, GET /team/roster joins users×memberships
 * for the caller's teams, GET /team/workspaces COUNTs DISTINCT
 * members per team, and the MCP `list_teams` tool runs the same
 * workspace count. One token looping any face (or rotating REST/MCP)
 * burns D1 reads — the survival line — at reconnect rate. All four
 * faces share one bucket so rotating cannot multiply the allowance.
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

async function mcpListTeams(env: Env, user: Identity) {
  const server = buildMcpServer(env, ctx, user);
  const [ct, st] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "t", version: "1" });
  await Promise.all([client.connect(ct), server.connect(st)]);
  try {
    const r = await client.callTool({ name: "list_teams", arguments: {} });
    return String((r.content as { text?: string }[])[0]?.text ?? "");
  } finally { await client.close(); }
}

describe("team-directory brake (members/roster/workspaces/list_teams, shared bucket)", () => {
  it("unauthenticated burns nothing; looping /team/members gets 429 and the twin faces share the bucket", async () => {
    sq = makeSqliteD1();
    resetDatabaseInit();
    await initializeDatabase({ DB: dbOf(sq) } as unknown as Env);
    setDbReady(true);
    const env = makeTestEnv(dbOf(sq) as any, { OAUTH_KV: makeMemoryKV() });
    const roots = await ensureTenantBootstrap(env);
    const owner = (await resolveIdentityByUserId(env, roots.ownerUserId))!;

    // Unauthenticated calls are refused before the brake and must not
    // burn the allowance (distinct IPs so the per-IP failure brake
    // does not mask the result).
    for (let i = 0; i < 70; i++) {
      const res = await worker.fetch(
        new Request("http://localhost/team/members", { headers: { "cf-connecting-ip": `203.0.113.${i + 1}` } }),
        env, ctx,
      );
      expect(res.status).toBe(401);
    }

    let deny: Response | undefined;
    let ok = 0;
    for (let i = 0; i < 75; i++) {
      const res = await worker.fetch(req("GET", "/team/members"), env, ctx);
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(200);
      ok++;
    }
    expect(deny, "/team/members loop never braked").toBeDefined();
    expect(ok).toBeLessThanOrEqual(60);
    expect(deny!.headers.get("Cache-Control")).toBe("private, no-store");
    expect(deny!.headers.get("Retry-After")).toBe("60");
    expect(deny!.headers.get("Access-Control-Allow-Origin")).toBeNull();

    // The twin faces share the bucket: rotating cannot multiply it.
    expect((await worker.fetch(req("GET", "/team/roster"), env, ctx)).status).toBe(429);
    expect((await worker.fetch(req("GET", "/team/workspaces"), env, ctx)).status).toBe(429);
    expect(await mcpListTeams(env, owner)).toContain("Rate limited");
  });
});
