import { describe, it, expect } from "vitest";
import { applyInsightResolution, resolveEntryAction } from "../../src/memory/actions";
import { makeTestDb, makeTestEnv } from "../helpers/make-env";
import type { Identity } from "../../src/lib/identity";

// Brain141: the resolve/insight action faces bare-parsed stored tags (and
// vector_ids) or read a corrupt column as [] -- not held, no markers -- so
// one polluted row threw the whole insight batch, a string-form column
// passed includes() by substring, done/received rewrote from a guessed
// empty set, and held content could echo in the received reply.
// Unverifiable tags now refuse/skip with nothing written.
const identity = { userId: "owner", role: "admin", personalWorkspaceId: "ws1", companyWorkspaceIds: [] } as unknown as Identity;
const change = { actorId: "owner", channel: "test" } as any;
const ctx = { waitUntil: (_p: Promise<unknown>) => {} };

async function seed(tags: string, extra = "") {
  const env = makeTestEnv(makeTestDb());
  await env.DB.prepare(
    `INSERT INTO entries (id, content, tags, source, created_at, vector_ids, workspace_id, actor_id ${extra}) VALUES (?, ?, ?, ?, ?, ?, ?, ? ${extra ? ", ?" : ""})`,
  ).bind("e1", "secret held body", tags, "api", 1, "[]", "ws1", "owner", ...(extra ? ["x"] : [])).run();
  return env;
}
const readTags = async (env: any) =>
  (await env.DB.prepare(`SELECT tags FROM entries WHERE id = ?`).bind("e1").first()).tags;

describe("actions stored tags face (Brain141)", () => {
  it("corrupt / string-form tags refuse done and still_true, row untouched", async () => {
    for (const bad of ["not json{", '"task"', '{"a":1}', "42"]) {
      const env = await seed(bad);
      const done = await resolveEntryAction(env as any, ctx, identity, "e1", "done", undefined, change);
      expect(done).toMatchObject({ ok: false, status: 400 });
      const still = await resolveEntryAction(env as any, ctx, identity, "e1", "still_true", undefined, change);
      expect(still).toMatchObject({ ok: false, status: 400 });
      expect(await readTags(env)).toBe(bad);
    }
  });

  it("clean task tags still resolve done, astral tag preserved", async () => {
    const env = await seed(JSON.stringify(["task", "emoji:😀"]));
    const done = await resolveEntryAction(env as any, ctx, identity, "e1", "done", undefined, change);
    expect(done).toMatchObject({ ok: true });
    const tags = JSON.parse(await readTags(env));
    expect(tags).toContain("emoji:😀");
    expect(JSON.stringify(tags)).not.toContain("�");
  });

  it("insight batch skips corrupt/string-form rows, clean row resolves", async () => {
    const env = makeTestEnv(makeTestDb());
    const ins = `INSERT INTO entries (id, content, tags, source, created_at, vector_ids, workspace_id, actor_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
    await env.DB.prepare(ins).bind("bad1", "x", "not json{", "api", 1, "[]", "ws1", "owner").run();
    await env.DB.prepare(ins).bind("bad2", "x", '"auto-insight"', "api", 1, '"v1"', "ws1", "owner").run();
    await env.DB.prepare(ins).bind("good", "x", JSON.stringify(["auto-insight"]), "api", 1, "[]", "ws1", "owner").run();
    const found = [
      { id: "bad1", tags: "not json{", vector_ids: "[]", workspace_id: "ws1" },
      { id: "bad2", tags: '"auto-insight"', vector_ids: '"v1"', workspace_id: "ws1" },
      { id: "good", tags: JSON.stringify(["auto-insight"]), vector_ids: "[]", workspace_id: "ws1" },
    ];
    const res = await applyInsightResolution(env as any, ctx, change, found as any, 3, "confirm");
    expect(res.resolved).toEqual(["good"]);
    expect(res.skipped).toBe(2);
  });
});
