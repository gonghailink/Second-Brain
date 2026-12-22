/**
 * Brief config single-read (registry: docs/firewall-registry/README.md).
 *
 * The MCP agent brief resolved the config blob once for calibration
 * and changes, then standingBriefItems resolved the same blob again
 * whenever a project was given. The lean brief resolved it in
 * standingBriefItems and again inside getChanges (which was passed
 * no config). Looping either face at the brief brake limit paid two
 * KV reads for one identical blob. Each face now resolves config
 * once per call and threads it through.
 */
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { computeAgentBrief, computeLeanBrief } from "../../src/brief/compute";
import { makeSqliteD1, type SqliteD1 } from "../helpers/sqlite-d1";
import { makeTestEnv, makeMemoryKV } from "../helpers/make-env";
import { resetDatabaseInit, initializeDatabase } from "../../src/db/init";
import type { Identity } from "../../src/lib/identity";
import type { Env } from "../../src/env";

let sqlite: SqliteD1;
let env: Env;
let configGets = 0;
const ctx = { waitUntil: (_: Promise<unknown>) => {} } as any;
const identity: Identity = {
  userId: "u1", role: "admin", personalWorkspaceId: "", companyWorkspaceIds: [], defaultShare: "",
};
const project = {
  id: "site", workspace_id: "", name: "Site", description: "",
  aliases: [], status: "active" as const, created_at: 1, updated_at: null,
};

beforeEach(async () => {
  resetDatabaseInit();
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
  configGets = 0;
});
afterEach(() => sqlite.close());

describe("brief config single-read", () => {
  it("MCP agent brief with a project pays one config KV read", async () => {
    configGets = 0;
    await computeAgentBrief(env, ctx, identity, [project]);
    expect(configGets).toBe(1);
  }, 120_000);

  it("lean brief with a project pays one config KV read", async () => {
    configGets = 0;
    await computeLeanBrief(env, ctx, identity, [project]);
    expect(configGets).toBe(1);
  }, 120_000);

  it("lean brief without a project still pays exactly one", async () => {
    configGets = 0;
    await computeLeanBrief(env, ctx, identity);
    expect(configGets).toBe(1);
  }, 120_000);
});
