// Brain149: undo stored-tags face — corrupt/string-form tags columns must
// refuse untouched, never crash or read held state by substring.
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { makeSqliteD1, type SqliteD1 } from "../helpers/sqlite-d1";
import { makeAIMock, makeMemoryKV, makeTestEnv, makeVectorizeMock } from "../helpers/make-env";
import { initializeDatabase, resetDatabaseInit } from "../../src/db/init";
import { ensureTenantBootstrap } from "../../src/lib/tenancy";
import { resolveIdentityByUserId, type Identity } from "../../src/lib/identity";
import { captureEntry } from "../../src/capture/entry";
import { updateEntryContent } from "../../src/capture/store";
import { revertEntry } from "../../src/memory/undo";
import { DEFAULTS } from "../../src/config";
import type { Env } from "../../src/env";

const ctx = { waitUntil: () => {} } as unknown as ExecutionContext;
let sqlite: SqliteD1; let env: Env; let owner: Identity;
beforeEach(async () => {
  resetDatabaseInit(); sqlite = makeSqliteD1();
  env = makeTestEnv(undefined, { DB: sqlite.db as unknown as Env["DB"], OAUTH_KV: makeMemoryKV(), VECTORIZE: makeVectorizeMock(), AI: makeAIMock() });
  await initializeDatabase(env);
  const roots = await ensureTenantBootstrap(env);
  owner = (await resolveIdentityByUserId(env, roots.ownerUserId))!;
});
afterEach(() => sqlite.close());
const change = () => ({ actorId: owner.userId, channel: "rest" as const });

describe("undo stored tags face", () => {
  it("corrupt and string-form current tags refuse stale, row untouched; clean undo still works", async () => {
    const cap: any = await captureEntry("Fact one 😀", ["work"], "api", env, ctx, undefined,
      { workspaceId: owner.personalWorkspaceId, actorId: owner.userId }, undefined, { channel: "rest" });
    const id = cap.id ?? cap.entryId;
    expect(id).toBeTruthy();
    await updateEntryContent(env, id, "Fact two", DEFAULTS, undefined, undefined, { workspaceId: owner.personalWorkspaceId, actorId: owner.userId }, change(), owner.personalWorkspaceId);
    for (const bad of ["{bad json", JSON.stringify("quarantine:held"), JSON.stringify({ held: true })]) {
      await env.DB.prepare(`UPDATE entries SET tags = ? WHERE id = ?`).bind(bad, id).run();
      const out = await revertEntry(env, owner, id, change(), DEFAULTS, undefined, owner.personalWorkspaceId);
      expect(out.status).toBe("stale");
      const row: any = await env.DB.prepare(`SELECT content, tags FROM entries WHERE id = ?`).bind(id).first();
      expect(row.content).toBe("Fact two"); expect(row.tags).toBe(bad);
    }
    await env.DB.prepare(`UPDATE entries SET tags = ? WHERE id = ?`).bind(JSON.stringify(["work"]), id).run();
    const ok = await revertEntry(env, owner, id, change(), DEFAULTS, undefined, owner.personalWorkspaceId);
    expect(["reverted", "no_change"]).toContain(ok.status);
  });
});
