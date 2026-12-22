/**
 * Entry-history brake (registry: docs/firewall-registry/README.md).
 *
 * GET /entry and the MCP `history` tool are the unbounded-timeline
 * shape left unbraked: both call readEntryTimeline with
 * limit=undefined, so every entry_events row of the entry's current
 * life is read back, JSON-parsed and label-resolved per call (plus
 * the version chain, and on MCP the unbounded supersedes-edge
 * read). An event-heavy entry costs its whole event count in D1
 * rows read per call, on either face. One member token looping
 * either face (or rotating REST/MCP) burns D1 reads — the
 * survival line — at reconnect rate. Both faces share one bucket
 * so rotating cannot multiply the allowance.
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

async function mcpHistory(env: Env, user: Identity, id: string) {
  const server = buildMcpServer(env, ctx, user);
  const [ct, st] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "t", version: "1" });
  await Promise.all([client.connect(ct), server.connect(st)]);
  try {
    const r = await client.callTool({ name: "history", arguments: { id } });
    return String((r.content as { text?: string }[])[0]?.text ?? "");
  } finally { await client.close(); }
}

describe("entry-history brake (REST /entry + MCP history twin, shared bucket)", () => {
  it("unauthenticated/bad params burn nothing; looping /entry gets 429 and MCP history shares the bucket", async () => {
    sq = makeSqliteD1();
    resetDatabaseInit();
    await initializeDatabase({ DB: dbOf(sq) } as unknown as Env);
    setDbReady(true);
    const env = makeTestEnv(dbOf(sq) as any, { OAUTH_KV: makeMemoryKV() });
    const roots = await ensureTenantBootstrap(env);
    const owner = (await resolveIdentityByUserId(env, roots.ownerUserId))!;
    await env.DB.prepare(
      `INSERT INTO entries (id, content, tags, source, created_at, updated_at, vector_ids, workspace_id, actor_id)
       VALUES ('hot', 'text', '[]', 'api', 0, NULL, '[]', ?, ?)`,
    ).bind(owner.personalWorkspaceId, owner.userId).run();

    // Unauthenticated calls are refused before the brake and must not
    // burn the allowance (distinct IPs so the per-IP failure brake
    // does not mask the result).
    for (let i = 0; i < 70; i++) {
      const res = await worker.fetch(
        new Request("http://localhost/entry?id=hot", { headers: { "cf-connecting-ip": `203.0.113.${i + 1}` } }),
        env, ctx,
      );
      expect(res.status).toBe(401);
    }

    // Bad params are refused before the brake too, on both faces.
    for (let i = 0; i < 70; i++) {
      const res = await worker.fetch(req("GET", "/entry"), env, ctx);
      expect(res.status).toBe(400);
    }
    expect(await mcpHistory(env, owner, "  ")).toContain("id is required");

    let deny: Response | undefined;
    let ok = 0;
    for (let i = 0; i < 75; i++) {
      const res = await worker.fetch(req("GET", "/entry?id=hot"), env, ctx);
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(200);
      ok++;
    }
    expect(deny, "/entry loop never braked").toBeDefined();
    expect(ok).toBeLessThanOrEqual(60);
    expect(deny!.headers.get("Cache-Control")).toBe("private, no-store");
    expect(deny!.headers.get("Retry-After")).toBe("60");
    expect(deny!.headers.get("Access-Control-Allow-Origin")).toBeNull();

    // The MCP twin shares the bucket: rotating faces cannot
    // multiply it.
    expect(await mcpHistory(env, owner, "hot")).toContain("Rate limited");
  });
});
