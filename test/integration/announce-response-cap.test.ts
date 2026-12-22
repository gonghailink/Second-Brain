/**
 * Announce mesh response body cap (registry: docs/firewall-registry/README.md).
 *
 * POST /internal/announce publishes to the team mesh over an external
 * fetch and only checks the reply contains "stored", but read it with
 * an unbounded resp.text(): the mesh endpoint is our own gateway, yet
 * the response bytes are still upstream-controlled, and a broken or
 * compromised upstream could buffer a huge (or endless) body whole
 * into isolate memory on every poke — the same shape capped on the
 * ICS/IMAP/external-AI/Notion/Workers-AI faces. The real reply is a
 * small JSON-RPC/SSE ack, so it is now read under a streaming cap;
 * an over-cap reply fails the publish (502) and does not advance the
 * watermark, so the next scheduled poke retries.
 */
import { describe, it, expect, afterEach, vi } from "vitest";
import worker from "../../src/index";
import { makeSqliteD1, type SqliteD1 } from "../helpers/sqlite-d1";
import { makeTestEnv, makeMemoryKV } from "../helpers/make-env";
import { req } from "../helpers/make-request";
import { initializeDatabase, resetDatabaseInit } from "../../src/db/init";
import { setDbReady } from "../../src/runtime/state";
import type { Env } from "../../src/env";

const ctx = { waitUntil: (_: Promise<unknown>) => {} } as any;
const TEAM_WS = "ws-b0cbfb3e-d55e-49b9-a2a9-4dbad2eea9af";

let sq: SqliteD1 | null = null;
afterEach(() => { sq?.close(); sq = null; setDbReady(false); vi.unstubAllGlobals(); });

function dbOf(s: SqliteD1) {
  return { prepare: (sql: string) => s.db.prepare(sql), exec: (sql: string) => s.db.exec(sql), batch: (stmts: any[]) => s.db.batch(stmts) };
}

async function seededEnv() {
  sq = makeSqliteD1();
  resetDatabaseInit();
  await initializeDatabase({ DB: dbOf(sq) } as unknown as Env);
  setDbReady(true);
  const now = Date.now();
  sq.db.prepare(
    `INSERT INTO entries (id, content, tags, source, created_at, vector_ids, workspace_id, actor_id)
     VALUES (?, ?, '[]', 'api', ?, '[]', ?, 'usr-db02a2a6')`,
  ).bind("entry-cap-1", "cap probe entry", now, TEAM_WS).run();
  sq.db.prepare(
    `INSERT INTO entry_events (id, entry_id, actor_id, event, payload, created_at)
     VALUES (?, ?, 'usr-db02a2a6', 'created', '{}', ?)`,
  ).bind("event-cap-1", "entry-cap-1", now).run();
  const kv = makeMemoryKV();
  const env = makeTestEnv(dbOf(sq) as any, {
    OAUTH_KV: kv,
    MESH_ANNOUNCE_TOKEN: "announce-test-token",
  } as any);
  return { env, kv };
}

describe("announce mesh response body cap", () => {
  it("rejects an over-cap mesh reply and does not advance the watermark", async () => {
    const { env, kv } = await seededEnv();
    const huge = "x".repeat(1024 * 1024) + "stored";
    vi.stubGlobal("fetch", vi.fn(async () => new Response(huge, { status: 200 })));
    const res = await worker.fetch(req("POST", "/internal/announce?tier=rt"), env, ctx);
    expect(res.status).toBe(502);
    expect(await kv.get("announce:wm:v1")).toBeNull();
  });

  it("a normal small stored ack still announces and advances the watermark", async () => {
    const { env, kv } = await seededEnv();
    vi.stubGlobal("fetch", vi.fn(async () =>
      new Response(JSON.stringify({ result: { content: [{ text: "stored" }] } }), { status: 200 })));
    const res = await worker.fetch(req("POST", "/internal/announce?tier=rt"), env, ctx);
    expect(res.status).toBe(200);
    const body = await res.json() as any;
    expect(body.announced).toBe(1);
    expect(await kv.get("announce:wm:v1")).not.toBeNull();
  });
});
