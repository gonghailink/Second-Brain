import { describe, it, expect } from "vitest";
import { restampVectorWorkspace } from "../../src/capture/share";

// Brain blueprint body127: the share re-stamp held gate failed OPEN —
// corrupt or non-array stored tags were caught and read as "not held",
// so re-stamping revived a held (or unverifiable) row's vector in the
// index. vector_ids/tags were also bare JSON.parse casts: a
// string-form column masqueraded as the id list itself.
function mockEnv(rows: { id: string; tags: string }[], vectors: any[]) {
  const upserted: any[] = [];
  const env = {
    DB: {
      prepare: () => ({
        bind: () => ({ all: async () => ({ results: rows }) }),
      }),
    },
    VECTORIZE: {
      getByIds: async (ids: string[]) => vectors.filter(v => ids.includes(v.id)),
      upsert: async (vs: any[]) => { upserted.push(...vs); },
    },
  };
  return { env: env as any, upserted };
}

describe("share stored held face (body127)", () => {
  it("does not re-stamp vectors whose parent is held or unverifiable", async () => {
    const rows = [
      { id: "clean", tags: JSON.stringify(["note"]) },
      { id: "held", tags: JSON.stringify(["quarantine:jev", "status:draft"]) },
      { id: "corrupt", tags: "{not json" },
      { id: "string-form", tags: JSON.stringify("quarantine:jev") },
      { id: "object-form", tags: JSON.stringify({ held: true }) },
    ];
    const vectors = rows.map(r => ({
      id: `v-${r.id}`, values: [0.1], metadata: { parentId: r.id },
    }));
    // Legacy vector with no parentId keeps the existing contract.
    vectors.push({ id: "v-legacy", values: [0.1], metadata: {} } as any);
    const { env, upserted } = mockEnv(rows, vectors);
    const res = await restampVectorWorkspace(env, vectors.map(v => v.id), "ws-company");
    expect(upserted.map(v => v.id).sort()).toEqual(["v-clean", "v-legacy"]);
    expect(upserted.every(v => v.metadata.workspace_id === "ws-company")).toBe(true);
    expect(res.ok).toBe(false);
  });

  it("re-stamps clean parents whole, astral metadata untouched", async () => {
    const rows = [{ id: "p1", tags: JSON.stringify(["tag\u{1F600}"]) }];
    const vectors = [{ id: "v1", values: [0.1], metadata: { parentId: "p1", note: "ok\u{1F600}" } }];
    const { env, upserted } = mockEnv(rows, vectors);
    const res = await restampVectorWorkspace(env, ["v1"], "ws");
    expect(res.ok).toBe(true);
    expect(upserted).toHaveLength(1);
    expect(upserted[0].metadata.note).toBe("ok\u{1F600}");
  });
});
