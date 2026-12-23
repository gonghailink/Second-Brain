/**
 * Resolve/outcome/insight config read laziness (registry:
 * docs/firewall-registry/README.md).
 *
 * resolveEntryAction, resolveDecisionOutcome and
 * applyInsightResolution each resolved config from KV at function
 * entry, before any validation: a snooze with no until, an unknown
 * id, a non-standing/non-ledger row and an all-skipped insight
 * batch all paid one config KV read for a no-work answer. Inside
 * the shared entry-write brake (120/min) a loop of invented ids
 * therefore burned a config read per miss on top of the row read
 * the target-row miss brake already counts. Config is now resolved
 * lazily, only once a call is actually going to write (or parse a
 * snooze date, which needs the timezone).
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { resolveEntryAction, resolveDecisionOutcome, applyInsightResolution } from "../../src/memory/actions";
import { makeSqliteD1, type SqliteD1 } from "../helpers/sqlite-d1";
import { makeTestEnv, makeMemoryKV } from "../helpers/make-env";
import { initializeDatabase, resetDatabaseInit } from "../../src/db/init";
import { ensureTenantBootstrap } from "../../src/lib/tenancy";
import { resolveIdentityByUserId, type Identity } from "../../src/lib/identity";
import type { Env } from "../../src/env";

let sqlite: SqliteD1;
let env: Env;
let owner: Identity;
let configGets = 0;
let pending: Promise<unknown>[] = [];
const ctx = { waitUntil: (p: Promise<unknown>) => { pending.push(p); } };
const change = () => ({ actorId: owner.userId, channel: "mcp" as const });

beforeEach(async () => {
  resetDatabaseInit();
  pending = [];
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
  const roots = await ensureTenantBootstrap(env);
  owner = (await resolveIdentityByUserId(env, roots.ownerUserId))!;
});
afterEach(async () => { await Promise.all(pending); sqlite.close(); });

describe("actions lazy config read", () => {
  it("resolve no-work answers pay zero config KV reads", async () => {
    sqlite.seed({ id: "plain", content: "plain text", createdAt: 1000 });

    configGets = 0;
    const snooze = await resolveEntryAction(env, ctx, owner, "plain", "snooze", undefined, change());
    expect(snooze).toMatchObject({ ok: false, status: 400 });
    expect(configGets).toBe(0);

    const missing = await resolveEntryAction(env, ctx, owner, "nope", "done", undefined, change());
    expect(missing).toMatchObject({ ok: false, status: 404 });
    expect(configGets).toBe(0);

    const notStanding = await resolveEntryAction(env, ctx, owner, "plain", "stop_standing", undefined, change());
    expect(notStanding).toMatchObject({ ok: false, status: 400 });
    expect(configGets).toBe(0);
  }, 120_000);

  it("outcome no-work answers pay zero config KV reads", async () => {
    sqlite.seed({ id: "plain", content: "plain text", createdAt: 1000 });

    configGets = 0;
    const missing = await resolveDecisionOutcome(env, ctx, owner, "nope", "right", undefined, change());
    expect(missing).toMatchObject({ ok: false, status: 404 });
    expect(configGets).toBe(0);

    const notLedger = await resolveDecisionOutcome(env, ctx, owner, "plain", "right", undefined, change());
    expect(notLedger).toMatchObject({ ok: false, status: 400 });
    expect(configGets).toBe(0);
  }, 120_000);

  it("all-skipped insight resolution pays zero config KV reads", async () => {
    configGets = 0;
    const result = await applyInsightResolution(
      env, ctx, change(),
      [{ id: "x", tags: JSON.stringify(["status:canonical"]), vector_ids: "[]", workspace_id: owner.personalWorkspaceId }],
      1, "confirm",
    );
    expect(result.resolved).toEqual([]);
    expect(configGets).toBe(0);
  }, 120_000);

  it("real resolve work still resolves config and writes", async () => {
    sqlite.seed({ id: "task1", content: "do the thing", createdAt: 1000, tags: ["task"] });

    configGets = 0;
    const done = await resolveEntryAction(env, ctx, owner, "task1", "done", undefined, change());
    expect(done.ok).toBe(true);
    expect(configGets).toBeGreaterThanOrEqual(1);
  }, 120_000);
});
