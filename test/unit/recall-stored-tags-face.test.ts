/**
 * Brain146: recall's main path read stored tags/vector_ids with bare
 * JSON.parse casts. One corrupt tags column threw the whole recall
 * away; a string-form column iterated as characters and read as not
 * held; a string-form vector_ids column flat-mapped into single
 * characters sent to getByIds. Unverifiable held state now excludes
 * the row (same as a recognized hold), unverifiable vector ids
 * contribute no vectors, and clean rows recall exactly as before.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fuseDenseAndKeyword, recallEntries } from "../../src/recall/search";
import { resetDatabaseInit, initializeDatabase } from "../../src/db/init";
import { makeSqliteD1, type SqliteD1 } from "../helpers/sqlite-d1";
import { makeTestEnv, makeMemoryKV, makeVectorizeMock } from "../helpers/make-env";
import { resetFtsReadyMemo } from "../../src/recall/fts";
import { FTS_READY_KV_KEY } from "../../src/constants";
import type { Env } from "../../src/env";
import type { KeywordRow } from "../../src/recall/types";

const NOW = Date.now();
const ctx = { waitUntil: (_: Promise<unknown>) => {} } as ExecutionContext;

describe("fuseDenseAndKeyword stored tags face", () => {
  const row = (id: string, tags: string): KeywordRow => ({
    id, tags, source: "api", created_at: NOW, content: "widget gadget ledger",
    hits: new Map<string, 0 | 1 | 2>([["widget", 2]]),
  });
  const corpus = { df: new Map([["widget", 5]]), total: 200 };

  it("skips corrupt/string-form/object/held rows, keeps the clean row whole", () => {
    const out = fuseDenseAndKeyword([], [
      row("corrupt", "{not json"),
      row("string-form", '"quarantine:jev"'),
      row("object-form", '{"quarantine:jev":true}'),
      row("held", '["quarantine:jev","status:draft"]'),
      row("clean", '["work","emoji-😀"]'),
    ], ["widget"], true, corpus, 0.5);
    expect(out.map(m => m.id)).toEqual(["clean"]);
    expect((out[0].metadata as any).tags).toEqual(["work", "emoji-😀"]);
    expect(JSON.stringify(out)).not.toContain("\uFFFD");
  });
});

describe("recallEntries stored tags/vector_ids face", () => {
  let sqlite: SqliteD1;
  let env: Env;
  let getByIds: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    resetDatabaseInit();
    resetFtsReadyMemo();
    sqlite = makeSqliteD1();
    getByIds = vi.fn(async (ids: string[]) =>
      ids.map(id => ({ id, values: [] as number[], metadata: { parentId: "clean" } })));
    env = makeTestEnv(undefined, {
      DB: sqlite.db as unknown as Env["DB"],
      OAUTH_KV: makeMemoryKV(),
      VECTORIZE: makeVectorizeMock({
        query: vi.fn().mockRejectedValue(new Error("index unavailable")),
        getByIds: getByIds as never,
      }),
    });
    await initializeDatabase(env);
    await env.OAUTH_KV.put(FTS_READY_KV_KEY, "1");
    resetFtsReadyMemo();
  });
  afterEach(() => { sqlite.close(); });

  const corrupt = async (id: string, column: "tags" | "vector_ids", value: string) => {
    await sqlite.db.prepare(`UPDATE entries SET ${column} = ? WHERE id = ?`).bind(value, id).run();
  };

  it("one corrupt tags row does not throw the recall or render; the clean row still matches", async () => {
    sqlite.seed({ id: "clean", content: "widget gadget ledger clean note", createdAt: NOW - 2000, tags: ["work"] });
    sqlite.seed({ id: "corrupt", content: "widget gadget ledger corrupt note", createdAt: NOW - 1000, tags: ["work"] });
    await corrupt("corrupt", "tags", "{not json");

    const result = await recallEntries(
      { query: "widget gadget ledger", topK: 5, synthesize: false }, env, ctx,
    );
    expect(result.matches.map(m => m.id)).toEqual(["clean"]);
    expect(result.matches[0].tags).toEqual(["work"]);
  });

  it("tag recall sends only producer-shape vector ids to getByIds, never string-form characters", async () => {
    sqlite.seed({ id: "clean", content: "widget gadget ledger clean note", createdAt: NOW - 2000, tags: ["work"], vectorIds: ["clean-vec"] });
    sqlite.seed({ id: "badvec", content: "widget gadget ledger badvec note", createdAt: NOW - 1000, tags: ["work"], vectorIds: ["bad-vec"] });
    await corrupt("badvec", "vector_ids", '"bad-vec"');

    const result = await recallEntries(
      { query: "widget gadget ledger", topK: 5, tag: "work", synthesize: false }, env, ctx,
    );
    const sent = getByIds.mock.calls.flatMap(c => c[0] as string[]);
    expect(sent).toEqual(["clean-vec"]);
    expect(result.matches.map(m => m.id)).toContain("clean");
    expect(result.matches.map(m => m.id)).not.toContain("badvec");
  });
});
