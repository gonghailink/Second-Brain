import { describe, it, expect, beforeEach } from "vitest";
import worker from "../../src/index";
import { makeTestEnv, makeTestDb } from "../helpers/make-env";
import { req } from "../helpers/make-request";
import type { Env } from "../../src/env";
import type { D1Mock } from "../helpers/d1-mock";

const ctx = { waitUntil: (_: Promise<any>) => {} } as any;

// Brain181: the entries routes read stored tags/vector_ids with bare
// JSON.parse -- one corrupt column killed the whole backup export and
// the entry detail view, a string-form column echoed as a bare string,
// and a string-form vector_ids read as indexed.
describe("entries routes stored tags face (brain181)", () => {
  let env: Env;
  let db: D1Mock;

  beforeEach(() => {
    db = makeTestDb();
    env = makeTestEnv(db);
  });

  function seed(id: string, tags: string, vectorIds = '["v1"]') {
    db.entries.push({
      id, content: `Memory ${id} 😀`, tags, source: "api", created_at: 1000,
      vector_ids: vectorIds, recall_count: 0, importance_score: 0,
      contradiction_wins: 0, contradiction_losses: 0,
    });
  }

  it("export survives corrupt/string-form/planted tags columns", async () => {
    seed("clean", JSON.stringify(["work", "emoji:😀"]));
    seed("corrupt", "{not json");
    seed("stringform", JSON.stringify("work"));
    seed("planted", JSON.stringify(["ok", 42, "x".repeat(600), "bad\ud800tag"]));
    const res = await worker.fetch(req("GET", "/export"), env, ctx);
    expect(res.status).toBe(200);
    const data = await res.json() as any;
    const byId = new Map<string, any>(data.entries.map((e: any) => [e.id, e]));
    expect(byId.get("clean")!.tags).toEqual(["work", "emoji:😀"]);
    expect(byId.get("corrupt")!.tags).toEqual([]);
    expect(byId.get("stringform")!.tags).toEqual([]);
    expect(byId.get("planted")!.tags).toEqual(["ok"]);
    expect(JSON.stringify(data)).not.toContain("�");
  });

  it("entry detail survives corrupt tags and string-form vector_ids", async () => {
    seed("bad", "{not json", JSON.stringify("v1"));
    const res = await worker.fetch(req("GET", "/entry?id=bad"), env, ctx);
    expect(res.status).toBe(200);
    const data = await res.json() as any;
    expect(data.entry.tags).toEqual([]);
    expect(data.entry.indexed).toBe(false);
    expect(data.entry.content).toContain("😀");
  });

  it("entry detail keeps clean astral tags and real indexed state", async () => {
    seed("good", JSON.stringify(["emoji:😀"]), '["v1"]');
    const res = await worker.fetch(req("GET", "/entry?id=good"), env, ctx);
    expect(res.status).toBe(200);
    const data = await res.json() as any;
    expect(data.entry.tags).toEqual(["emoji:😀"]);
    expect(data.entry.indexed).toBe(true);
    expect(JSON.stringify(data)).not.toContain("�");
  });
});
