/**
 * Entry-mutation brake (registry: docs/firewall-registry/README.md).
 *
 * Capture/append/update and forget/restore/undo were braked, but the
 * remaining entry-mutation faces (REST POST /status, /share, /link,
 * /unlink and MCP set_status/share/link/unlink) were left: leaving
 * "deprecated" re-embeds the full content and entering it deletes
 * vectors, share runs a D1 batch (event + entry + edges) plus a
 * Vectorize re-stamp, link/unlink insert/delete edge rows — all D1
 * writes against the 100k/day free allowance. One member token
 * looping deprecated<->canonical, personal<->company or
 * link<->unlink burns embedding quota and D1 writes at reconnect
 * rate. They share the entry-write bucket (120/min per identity)
 * so rotating faces cannot multiply it.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import worker from "../../src/index";
import { makeSqliteD1, type SqliteD1 } from "../helpers/sqlite-d1";
import { makeTestEnv, makeMemoryKV } from "../helpers/make-env";
import { resetDatabaseInit, initializeDatabase } from "../../src/db/init";
import { ensureTenantBootstrap } from "../../src/lib/tenancy";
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

describe("entry-mutation brake", () => {
  it("brakes a link/unlink loop on the shared entry-write bucket, status/share share it: 429 private no-store no CORS, unauthenticated/bad burns nothing", async () => {
    const capA = await post("/capture", ADMIN, { content: "mutation brake probe entry a" });
    expect(capA.status).toBe(200);
    const idA = ((await capA.json()) as any).id as string;
    const capB = await post("/capture", ADMIN, { content: "mutation brake probe entry b" });
    expect(capB.status).toBe(200);
    const idB = ((await capB.json()) as any).id as string;
    expect(idA).toBeTruthy();
    expect(idB).toBeTruthy();

    for (let i = 0; i < 10; i++) {
      expect((await post("/status", null, { id: idA, status: "canonical" })).status).toBe(401);
    }
    for (let i = 0; i < 10; i++) {
      expect((await post("/link", ADMIN, {})).status).toBe(400);
    }

    // Two captures charged 2 of 120; each link+unlink pair charges 2,
    // so the loop must be denied within 59 pairs.
    let deny: Response | undefined;
    let pairs = 0;
    for (let i = 0; i < 70; i++) {
      const l = await post("/link", ADMIN, { source_id: idA, target_id: idB });
      if (l.status === 429) { deny = l; break; }
      expect(l.status).toBe(200);
      const u = await post("/unlink", ADMIN, { source_id: idA, target_id: idB });
      if (u.status === 429) { deny = u; break; }
      expect(u.status).toBe(200);
      pairs++;
    }
    expect(deny).toBeDefined();
    expect(pairs).toBeLessThanOrEqual(59);
    expect(deny!.headers.get("cache-control")).toContain("private");
    expect(deny!.headers.get("cache-control")).toContain("no-store");
    expect(deny!.headers.get("retry-after")).toBe("60");
    expect(deny!.headers.get("access-control-allow-origin")).toBeNull();

    // Same bucket: status and share are denied too, rotating faces
    // does not multiply the allowance.
    expect((await post("/status", ADMIN, { id: idA, status: "canonical" })).status).toBe(429);
    expect((await post("/share", ADMIN, { id: idA, workspace: "company" })).status).toBe(429);
  }, 120_000);
});
