/**
 * KV fan-out bulk read (registry: docs/firewall-registry/README.md).
 *
 * Three braked faces still fan out one KV get per key inside the
 * brake allowance: GET /integrations reads one record per provider
 * (six sequential gets), GET /stats/night reads one record per
 * readable workspace, and GET /tags reads one vocabulary blob per
 * readable workspace. The standing cache already reads its
 * per-workspace blobs with one bulk KV get; these faces now do the
 * same — one bulk call per face, same records, same answers.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import worker from "../../src/index";
import { makeSqliteD1, type SqliteD1 } from "../helpers/sqlite-d1";
import { makeTestEnv, makeMemoryKV } from "../helpers/make-env";
import { req } from "../helpers/make-request";
import { initializeDatabase, resetDatabaseInit } from "../../src/db/init";
import { ensureTenantBootstrap } from "../../src/lib/tenancy";
import { setDbReady } from "../../src/runtime/state";
import { nightSummaryKey } from "../../src/runtime/night-summary";
import { tagVocabularyKey } from "../../src/tags/vocabulary";
import type { Env } from "../../src/env";

const ctx = { waitUntil: (_: Promise<unknown>) => {} } as any;

let sq: SqliteD1;
let env: Env;
let kvGets: (string | string[])[];

function countingKV(): KVNamespace {
  const inner = makeMemoryKV();
  kvGets = [];
  return {
    ...inner,
    get: async (keyOrKeys: string | string[], type?: string) => {
      kvGets.push(keyOrKeys);
      return (inner.get as any)(keyOrKeys, type);
    },
  } as unknown as KVNamespace;
}

const getsWithPrefix = (prefix: string) =>
  kvGets.filter((k) =>
    Array.isArray(k) ? k.some((key) => key.startsWith(prefix)) : k.startsWith(prefix),
  );

beforeEach(async () => {
  resetDatabaseInit();
  sq = makeSqliteD1();
  env = makeTestEnv(undefined, {
    DB: sq.db as unknown as Env["DB"],
    OAUTH_KV: countingKV(),
  });
  await initializeDatabase(env);
  setDbReady(true);
  await ensureTenantBootstrap(env);
});
afterEach(() => {
  sq.close();
  setDbReady(false);
});

describe("KV fan-out faces read in one bulk get", () => {
  it("GET /integrations: one bulk get for all six providers, seeded record still shows", async () => {
    const roots = await ensureTenantBootstrap(env);
    await env.OAUTH_KV.put("integrations:notion", JSON.stringify({
      provider: "notion",
      authKind: "token",
      credentials: { token: "seeded" },
      config: { mirrorWorkspace: "personal", connectedByUserId: roots.ownerUserId },
      status: "connected",
      workspaceName: "Acme",
      lastSyncedAt: null,
      lastSyncError: null,
      itemMap: {},
      createdAt: 1_700_000_000_000,
      updatedAt: 1_700_000_000_000,
    }));

    kvGets.length = 0;
    const res = await worker.fetch(req("GET", "/integrations"), env, ctx);
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.integrations).toHaveLength(6);
    const notion = body.integrations.find((i: any) => i.id === "notion" || i.provider === "notion");
    expect(notion?.connected ?? notion?.status).toBeTruthy();

    const gets = getsWithPrefix("integrations:");
    expect(gets).toHaveLength(1);
    expect(Array.isArray(gets[0])).toBe(true);
    expect((gets[0] as string[]).length).toBe(6);
  }, 120_000);

  it("GET /stats/night: one bulk get for every readable workspace, sums unchanged", async () => {
    const roots = await ensureTenantBootstrap(env);
    await env.OAUTH_KV.put(nightSummaryKey(roots.ownerPersonalWorkspaceId), JSON.stringify(
      { ranAt: 1700000000000, linksInferred: 1, insightsProposed: 0, digestsWritten: 1, claimsFlagged: 1 },
    ));
    await env.OAUTH_KV.put(nightSummaryKey(roots.companyWorkspaceId), JSON.stringify(
      { ranAt: 1700000100000, linksInferred: 2, insightsProposed: 0, digestsWritten: 0, claimsFlagged: 3 },
    ));

    kvGets.length = 0;
    const res = await worker.fetch(req("GET", "/stats/night"), env, ctx);
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body).toEqual({
      ok: true, ranAt: 1700000100000,
      linksInferred: 3, insightsProposed: 0, digestsWritten: 1, claimsFlagged: 4,
    });

    const gets = getsWithPrefix("night:");
    expect(gets).toHaveLength(1);
    expect(Array.isArray(gets[0])).toBe(true);
    expect((gets[0] as string[]).length).toBeGreaterThanOrEqual(2);
  }, 120_000);

  it("GET /tags: one bulk get for every readable workspace vocabulary, union unchanged", async () => {
    const roots = await ensureTenantBootstrap(env);
    const fresh = Date.now();
    for (const [ws, tags] of [
      [roots.ownerPersonalWorkspaceId, ["alpha"]],
      [roots.companyWorkspaceId, ["beta"]],
      ["", ["gamma"]],
    ] as const) {
      await env.OAUTH_KV.put(tagVocabularyKey(ws), JSON.stringify({ tags, rebuiltAt: fresh }));
    }

    kvGets.length = 0;
    const res = await worker.fetch(req("GET", "/tags"), env, ctx);
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body).toEqual(expect.arrayContaining(["alpha", "beta", "gamma"]));

    const gets = getsWithPrefix("tags:vocabulary");
    expect(gets).toHaveLength(1);
    expect(Array.isArray(gets[0])).toBe(true);
    expect((gets[0] as string[]).length).toBeGreaterThanOrEqual(2);
  }, 120_000);
});
