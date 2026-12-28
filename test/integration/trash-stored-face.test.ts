import { describe, it, expect, afterEach, vi } from "vitest";
import { makeTrashEnv, trashNonce, type TrashEnv } from "../helpers/trash-env";
import { makeVectorizeMock } from "../helpers/make-env";
import { forgetEntry } from "../../src/capture/lifecycle";
import { deleteForever, getTrashedEntry, restoreEntry } from "../../src/memory/trash";
import { resolveConfig } from "../../src/config";

// Brain150: trash restore read row_json/tags with bare JSON.parse casts —
// a corrupt or string-form tags column fell back to [] (not held) and
// restore re-embedded content whose held state was unverifiable, while
// string-form vector_ids iterated as single characters into vector
// deletion on the disconnect/purge/delete-forever faces.
let t: TrashEnv;
afterEach(() => { t?.close(); vi.restoreAllMocks(); });

const forget = async (id: string) =>
  forgetEntry(id, t.env, { actorId: "u", channel: "rest" },
    { reason: "forget", config: await resolveConfig(t.env), purge: false },
    t.roots.ownerPersonalWorkspaceId);

const restore = async (id: string) => {
  const trashed = await getTrashedEntry(t.env, undefined, id);
  if (!trashed) throw new Error("not in trash");
  return restoreEntry(t.env, trashed, { actorId: "u", channel: "rest" }, await resolveConfig(t.env));
};

const setRowJson = async (id: string, mutate: (row: Record<string, unknown>) => void) => {
  const cur = await t.one<any>(`SELECT row_json FROM entries_trash WHERE id = ?`, id);
  const row = JSON.parse(cur.row_json);
  mutate(row);
  t.sqlite.db.prepare(`UPDATE entries_trash SET row_json = ? WHERE id = ?`).bind(JSON.stringify(row), id).run();
};

describe("trash stored face (brain150)", () => {
  it("unverifiable tags/row_json/edges/source refuse restore before embed, trash untouched", async () => {
    const upsert = vi.fn().mockResolvedValue({ mutationId: "m" });
    t = await makeTrashEnv({ VECTORIZE: makeVectorizeMock({ upsert }) });
    const cases: Array<[string, () => Promise<void> | void]> = [
      ["bad-tags", () => setRowJson("bad-tags", r => { r.tags = '["quarantine:instruction"'; })],
      ["string-tags", () => setRowJson("string-tags", r => { r.tags = '"quarantine:instruction"'; })],
      ["object-tags", () => setRowJson("object-tags", r => { r.tags = { 0: "quarantine:instruction" }; })],
      ["null-tags", () => setRowJson("null-tags", r => { r.tags = null; })],
      ["bad-source", () => setRowJson("bad-source", r => { r.source = { name: "api" }; })],
      ["bad-edges", () => { t.sqlite.db.prepare(`UPDATE entries_trash SET edges_json = 'not json' WHERE id = 'bad-edges'`).run(); }],
      ["array-row", () => { t.sqlite.db.prepare(`UPDATE entries_trash SET row_json = '[]' WHERE id = 'array-row'`).run(); }],
    ];
    for (const [id, corrupt] of cases) {
      t.seed(id);
      await forget(id);
      await corrupt();
    }
    upsert.mockClear();
    for (const [id] of cases) {
      expect((await restore(id)).status).toBe("conflict");
      expect(await t.one(`SELECT id FROM entries WHERE id = ?`, id)).toBeNull();
      expect(await t.one(`SELECT id FROM entries_trash WHERE id = ?`, id)).not.toBeNull();
    }
    expect(upsert).not.toHaveBeenCalled();
  });

  it("clean held and astral-tag rows still restore exactly as held/clean", async () => {
    const upsert = vi.fn().mockResolvedValue({ mutationId: "m" });
    t = await makeTrashEnv({ VECTORIZE: makeVectorizeMock({ upsert }) });
    t.seed("held-clean", { tags: '["quarantine:instruction","status:draft"]' });
    t.seed("astral", { tags: '["party-\\ud83c\\udf89"]' });
    await forget("held-clean");
    await forget("astral");
    upsert.mockClear();

    expect((await restore("held-clean")).status).toBe("restored");
    expect(upsert).not.toHaveBeenCalled();
    const held = await t.one<any>(`SELECT tags, vector_ids FROM entries WHERE id = 'held-clean'`);
    expect(JSON.parse(held.tags)).toContain("quarantine:instruction");
    expect(JSON.parse(held.vector_ids)).toEqual([]);

    expect((await restore("astral")).status).toBe("restored");
    const astral = await t.one<any>(`SELECT tags FROM entries WHERE id = 'astral'`);
    expect(JSON.parse(astral.tags)).toContain("party-\u{1F389}");
    expect(astral.tags).not.toContain("\uFFFD");
  });

  it("delete-forever string-form vector_ids deletes no character ids", async () => {
    const deleteByIds = vi.fn().mockResolvedValue({ mutationId: "m" });
    const getByIds = vi.fn(async (ids: string[]) =>
      ids.map(id => ({ id, values: [] as number[], metadata: { parentId: "gone" } })));
    t = await makeTrashEnv({ VECTORIZE: makeVectorizeMock({ deleteByIds, getByIds }) });
    t.seed("gone");
    await forget("gone");
    // String-form column: bare parse iterated 'a','b','c' as vector ids.
    t.sqlite.db.prepare(`UPDATE entries_trash SET vector_ids = '"abc"' WHERE id = 'gone'`).run();

    const res = await deleteForever(t.env, "gone", { actorId: "u", channel: "rest" },
      t.roots.ownerPersonalWorkspaceId, await trashNonce(t.env, "gone"));
    expect(res.status).toBe("deleted");
    // Only the deterministic legacy id for the row itself may be deleted.
    const deleted = deleteByIds.mock.calls.flatMap((c: any[]) => c[0] as string[]);
    expect(deleted).toEqual(["gone"]);
    if (res.status === "deleted") expect(res.deletedVectors).toBe(1);
  });
});
