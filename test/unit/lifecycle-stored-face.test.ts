/**
 * Brain128: lifecycle stored face. forget/deprecate/applyStatus used to
 * bare-JSON.parse the stored tags/vector_ids columns: a corrupt column
 * threw (forget could never delete the entry), a string-form column
 * masqueraded as the id list itself, and a status rewrite from a corrupt
 * tags column could wash away a hold tag hidden inside it.
 */
import { describe, it, expect, afterEach } from "vitest";
import { forgetEntry, deprecateEntry, applyStatus } from "../../src/capture/lifecycle";
import { makeTrashEnv, type TrashEnv } from "../helpers/trash-env";
import { resolveConfig } from "../../src/config";

let t: TrashEnv;
afterEach(() => t?.close());

const change = { actorId: "", channel: "rest" } as const;

describe("lifecycle stored face (brain128)", () => {
  it("forget still deletes when vector_ids/tags columns are corrupt, vectorCount 0", async () => {
    t = await makeTrashEnv();
    t.seed("x", { vector_ids: "not json", tags: "{broken" });
    const r = await forgetEntry("x", t.env, change, { reason: "forget", config: await resolveConfig(t.env), purge: false }, t.roots.ownerPersonalWorkspaceId);
    expect(r.status).toBe("deleted");
    if (r.status === "deleted") expect(r.vectorCount).toBe(0);
    expect(await t.one(`SELECT id FROM entries WHERE id = 'x'`)).toBeNull();
  });

  it("forget does not let a string-form vector_ids masquerade as the id list", async () => {
    t = await makeTrashEnv();
    t.seed("x", { vector_ids: '"v1"' });
    const r = await forgetEntry("x", t.env, change, { reason: "forget", config: await resolveConfig(t.env), purge: false }, t.roots.ownerPersonalWorkspaceId);
    expect(r.status).toBe("deleted");
    if (r.status === "deleted") expect(r.vectorCount).toBe(0);
  });

  it("deprecate lands the restrictive write over corrupt stored columns", async () => {
    t = await makeTrashEnv();
    t.seed("x", { vector_ids: "{broken", tags: '"quarantine:jev"' });
    const ok = await deprecateEntry("x", t.env, change, await resolveConfig(t.env), t.roots.ownerPersonalWorkspaceId);
    expect(ok).toBe(true);
    const row = await t.one(`SELECT tags, vector_ids FROM entries WHERE id = 'x'`);
    expect(JSON.parse(row!.tags)).toContain("status:deprecated");
    expect(row!.vector_ids).toBe("[]");
  });

  it("applyStatus refuses to rewrite unverifiable tags, preserving a hidden hold", async () => {
    t = await makeTrashEnv();
    t.seed("x", { tags: '["quarantine:jev",', vector_ids: '["v1"]' });
    const r = await applyStatus("x", "canonical", t.env, change, await resolveConfig(t.env), t.roots.ownerPersonalWorkspaceId);
    expect(r.status).toBe("not_found");
    const row = await t.one(`SELECT tags, vector_ids FROM entries WHERE id = 'x'`);
    expect(row!.tags).toBe('["quarantine:jev",');
    expect(row!.vector_ids).toBe('["v1"]');
  });

  it("applyStatus on clean tags reads string-form vector_ids as unindexed, not chars", async () => {
    t = await makeTrashEnv();
    t.seed("x", { tags: '["a"]', vector_ids: '"v1"' });
    const r = await applyStatus("x", "draft", t.env, change, await resolveConfig(t.env), t.roots.ownerPersonalWorkspaceId);
    expect(r.status).toBe("ok");
    if (r.status === "ok") expect(r.indexed).toBe(false);
    const row = await t.one(`SELECT tags FROM entries WHERE id = 'x'`);
    expect(JSON.parse(row!.tags)).toEqual(["a", "status:draft"]);
  });
});
