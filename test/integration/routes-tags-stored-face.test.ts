import { describe, it, expect, beforeEach } from "vitest";
import worker from "../../src/index";
import { makeTestEnv, makeTestDb } from "../helpers/make-env";
import { req } from "../helpers/make-request";
import type { Env } from "../../src/env";
import type { D1Mock } from "../helpers/d1-mock";

const ctx = { waitUntil: (_: Promise<any>) => {} } as any;

// Brain183: append/list/projects routes read stored tags with bare
// JSON.parse -- a corrupt column 500'd append and killed the whole
// list page; projects whole-parsed oversized columns per scanned row.
describe("routes stored tags face (brain183)", () => {
  let env: Env;
  let db: D1Mock;

  beforeEach(() => {
    db = makeTestDb();
    env = makeTestEnv(db);
  });

  function seed(id: string, tags: string) {
    db.entries.push({
      id, content: `Memory ${id} 😀`, tags, source: "api", created_at: 1000,
      vector_ids: '["v1"]', recall_count: 0, importance_score: 0,
      contradiction_wins: 0, contradiction_losses: 0,
    });
  }

  it("append refuses corrupt/string-form/planted tags, writes nothing", async () => {
    seed("corrupt", "{not json");
    seed("stringform", JSON.stringify("work"));
    seed("planted", JSON.stringify(["ok", "bad\ud800tag"]));
    for (const id of ["corrupt", "stringform", "planted"]) {
      const res = await worker.fetch(req("POST", "/append", { body: { id, addition: "more" } }), env, ctx);
      expect(res.status).toBe(409);
      const data = await res.json() as any;
      expect(data.error).toMatch(/unreadable/);
      expect(db.entries.find((e: any) => e.id === id).content).toBe(`Memory ${id} 😀`);
    }
  });

  it("list survives corrupt tags columns, clean astral row intact", async () => {
    seed("clean", JSON.stringify(["work", "emoji:😀"]));
    seed("corrupt", "{not json");
    seed("oversized", JSON.stringify(["x".repeat(300 * 1024)]));
    const res = await worker.fetch(req("GET", "/list"), env, ctx);
    expect(res.status).toBe(200);
    const text = await res.text();
    expect(text).toContain("😀");
    expect(text).not.toContain("�");
  });
});
