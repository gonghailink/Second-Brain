/**
 * Entry-version brake (registry: docs/firewall-registry/README.md).
 *
 * GET /entry/version and MCP `get(id, version)` are the version-chain
 * twin left unbraked when GET /entry + MCP `history` were braked:
 * both call readEntryVersion, which reads the entry row plus the
 * whole kept version chain (loadHistory, up to VERSION_KEEP rows —
 * config max 500, each carrying its content/diff) and reconstructs
 * the requested text per call. One member token looping either face
 * (or rotating REST/MCP, or rotating into /entry) burns D1 reads —
 * the survival line — at reconnect rate. Both faces ride the
 * entry-history bucket so rotating cannot multiply the allowance.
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
import { snapshotStatement, pruneStatement } from "../../src/memory/versions";
import type { Env } from "../../src/env";

const ctx = { waitUntil: (_: Promise<unknown>) => {} } as any;

let sq: SqliteD1 | null = null;
afterEach(() => { sq?.close(); sq = null; setDbReady(false); });

function dbOf(s: SqliteD1) {
  return { prepare: (sql: string) => s.db.prepare(sql), exec: (sql: string) => s.db.exec(sql), batch: (stmts: any[]) => s.db.batch(stmts) };
}

async function mcpGetVersion(env: Env, user: Identity, id: string, version: number) {
  const server = buildMcpServer(env, ctx, user);
  const [ct, st] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: "t", version: "1" });
  await Promise.all([client.connect(ct), server.connect(st)]);
  try {
    const r = await client.callTool({ name: "get", arguments: { id, version } });
    return String((r.content as { text?: string }[])[0]?.text ?? "");
  } finally { await client.close(); }
}

describe("entry-version brake (REST /entry/version + MCP get(version) twin, entry-history bucket)", () => {
  it("unauthenticated/bad params burn nothing; looping /entry/version gets 429 and MCP get(version) shares the bucket", async () => {
    sq = makeSqliteD1();
    resetDatabaseInit();
    await initializeDatabase({ DB: dbOf(sq) } as unknown as Env);
    setDbReady(true);
    const env = makeTestEnv(dbOf(sq) as any, { OAUTH_KV: makeMemoryKV() });
    const roots = await ensureTenantBootstrap(env);
    const owner = (await resolveIdentityByUserId(env, roots.ownerUserId))!;
    await env.DB.prepare(
      `INSERT INTO entries (id, content, tags, source, created_at, updated_at, vector_ids, workspace_id, actor_id)
       VALUES ('hot', 'first text', '[]', 'api', 0, NULL, '[]', ?, ?)`,
    ).bind(owner.personalWorkspaceId, owner.userId).run();
    // One real version row through the writer's own snapshot SQL.
    await sq.db.batch([
      snapshotStatement(env, {
        entryId: "hot", reason: "update",
        change: { actorId: owner.userId, channel: "rest" as any },
        content: { kind: "next", content: "second text" }, nextTags: [], now: 1000,
      }),
      sq.db.prepare(`UPDATE entries SET content = 'second text', updated_at = 1000 WHERE id = 'hot'`),
      pruneStatement(env, "hot", 20),
    ] as any[]);

    // Unauthenticated calls are refused before the brake and must not
    // burn the allowance (distinct IPs so the per-IP failure brake
    // does not mask the result).
    for (let i = 0; i < 70; i++) {
      const res = await worker.fetch(
        new Request("http://localhost/entry/version?id=hot&seq=1", { headers: { "cf-connecting-ip": `203.0.113.${i + 1}` } }),
        env, ctx,
      );
      expect(res.status).toBe(401);
    }

    // Bad params are refused before the brake too.
    for (let i = 0; i < 70; i++) {
      const res = await worker.fetch(req("GET", "/entry/version?id=hot"), env, ctx);
      expect(res.status).toBe(400);
    }

    let deny: Response | undefined;
    let ok = 0;
    for (let i = 0; i < 75; i++) {
      const res = await worker.fetch(req("GET", "/entry/version?id=hot&seq=1"), env, ctx);
      if (res.status === 429) { deny = res; break; }
      expect(res.status).toBe(200);
      ok++;
    }
    expect(deny, "/entry/version loop never braked").toBeDefined();
    expect(ok).toBeLessThanOrEqual(60);
    expect(deny!.headers.get("Cache-Control")).toBe("private, no-store");
    expect(deny!.headers.get("Retry-After")).toBe("60");
    expect(deny!.headers.get("Access-Control-Allow-Origin")).toBeNull();

    // The MCP twin shares the entry-history bucket: rotating faces
    // cannot multiply it.
    expect(await mcpGetVersion(env, owner, "hot", 1)).toContain("Rate limited");
  });
});
