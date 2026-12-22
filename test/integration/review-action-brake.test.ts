/**
 * Review-action brake (registry: docs/firewall-registry/README.md).
 *
 * Capture/append/update, forget/restore/undo and status/share/
 * link/unlink were braked, but the review-action write faces were
 * left: REST POST /stale/keep, /loops/resolve, /due/snooze,
 * /due/clear, /patterns/resolve, /standing/stop,
 * /decisions/outcome, /resurface/dismiss and the MCP resolve tool.
 * Each action writes a version snapshot + entry update + prune in
 * one D1 batch plus an audit event row (patterns/resolve does it
 * for up to ~98 ids per call, dismiss also deletes vectors;
 * resurface/dismiss writes KV state) — D1 writes against the
 * 100k/day free allowance. One member token looping snooze with
 * alternating dates burns D1 writes at reconnect rate. They share
 * the entry-write bucket (120/min per identity, patterns/resolve
 * weighted by id count) so rotating faces cannot multiply it.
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
import { resolveIdentityFromToken } from "../../src/lib/identity";
import type { Env } from "../../src/env";

const ctx = { waitUntil: (_: Promise<any>) => {} } as ExecutionContext;
const ADMIN = "test-token";

let sqlite: SqliteD1;
let env: Env;

function post(path: string, token: string | null, body: unknown): Promise<Response> {
  return worker.fetch(
    new Request(`http://localhost${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(body),
    }),
    env,
    ctx,
  );
}

beforeEach(async () => {
  resetDatabaseInit();
  sqlite = makeSqliteD1();
  env = makeTestEnv(undefined, {
    DB: sqlite.db as unknown as Env["DB"],
    OAUTH_KV: makeMemoryKV(),
  });
  await initializeDatabase(env);
  await ensureTenantBootstrap(env);
});

afterEach(() => {
  sqlite?.close();
});

describe("review-action brake", () => {
  it("brakes a snooze loop on the shared entry-write bucket, sibling faces and MCP resolve share it: 429 private no-store no CORS, unauthenticated/bad burns nothing", async () => {
    const cap = await post("/capture", ADMIN, { content: "review action brake probe entry" });
    expect(cap.status).toBe(200);
    const id = ((await cap.json()) as any).id as string;
    expect(id).toBeTruthy();

    for (let i = 0; i < 10; i++) {
      expect((await post("/due/snooze", null, { id, until: "2030-01-01" })).status).toBe(401);
    }
    for (let i = 0; i < 10; i++) {
      expect((await post("/due/snooze", ADMIN, {})).status).toBe(400);
    }

    // One capture charged 1 of 120; each snooze charges 1, so the
    // loop must be denied within 119 snoozes.
    let deny: Response | undefined;
    let ok = 0;
    for (let i = 0; i < 140; i++) {
      const r = await post("/due/snooze", ADMIN, { id, until: i % 2 ? "2030-01-01" : "2031-01-01" });
      if (r.status === 429) { deny = r; break; }
      expect(r.status).toBe(200);
      ok++;
    }
    expect(deny).toBeDefined();
    expect(ok).toBeLessThanOrEqual(119);
    expect(deny!.headers.get("cache-control")).toContain("private");
    expect(deny!.headers.get("cache-control")).toContain("no-store");
    expect(deny!.headers.get("retry-after")).toBe("60");
    expect(deny!.headers.get("access-control-allow-origin")).toBeNull();

    // Same bucket: every sibling review-action face is denied too,
    // rotating faces does not multiply the allowance.
    expect((await post("/due/clear", ADMIN, { id })).status).toBe(429);
    expect((await post("/loops/resolve", ADMIN, { id, action: "done" })).status).toBe(429);
    expect((await post("/stale/keep", ADMIN, { id })).status).toBe(429);
    expect((await post("/standing/stop", ADMIN, { id })).status).toBe(429);
    expect((await post("/decisions/outcome", ADMIN, { id, result: "right" })).status).toBe(429);
    expect((await post("/patterns/resolve", ADMIN, { id, action: "confirm" })).status).toBe(429);
    expect((await post("/resurface/dismiss", ADMIN, { id })).status).toBe(429);

    // MCP resolve shares the same bucket for the same identity.
    const identity = (await resolveIdentityFromToken(ADMIN, env))!;
    const server = buildMcpServer(env, ctx, identity);
    const [ct, st] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "review-action-brake-test", version: "1" });
    await Promise.all([client.connect(ct), server.connect(st)]);
    try {
      const result = await client.callTool({
        name: "resolve",
        arguments: { id, action: "snooze", until: "2030-06-01" },
      });
      const text = String((result.content as { text?: string }[])[0]?.text ?? "");
      expect(text).toMatch(/rate.?limit/i);
    } finally {
      await client.close();
      await server.close();
    }
  }, 120_000);
});
