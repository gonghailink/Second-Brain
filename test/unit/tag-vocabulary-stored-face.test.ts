/**
 * Brain148: the tag-vocabulary KV blob was parsed unbounded and its tags
 * served as-is (oversized/lone-surrogate strings into GET /tags and query
 * inference), and one corrupt entries.tags row made json_each throw
 * "malformed JSON", killing the whole vocabulary rebuild forever.
 */
import { describe, it, expect } from "vitest";
import { getTagVocabulary, rememberTags, TAG_VOCABULARY_KEY } from "../../src/tags/vocabulary";
import type { Env } from "../../src/env";

function fakeEnv(blob: string | null, scanRows: unknown[] = []) {
  const kv = new Map<string, string>();
  if (blob !== null) kv.set(TAG_VOCABULARY_KEY, blob);
  const sqls: string[] = [];
  const env = {
    OAUTH_KV: {
      get: async (k: string) => kv.get(k) ?? null,
      put: async (k: string, v: string) => { kv.set(k, v); },
    },
    DB: {
      prepare: (sql: string) => {
        sqls.push(sql);
        return { bind: () => ({ all: async () => ({ results: scanRows }) }), all: async () => ({ results: scanRows }) };
      },
    },
  } as unknown as Env;
  return { env, kv, sqls };
}

describe("tag vocabulary stored face (brain148)", () => {
  it("rebuilds a polluted fresh blob to producer tags only", async () => {
    const blob = JSON.stringify({
      tags: ["work", "work", "x".repeat(513), "\ud800bad", "", 42, null, "emoji-\u{1F600}"],
      rebuiltAt: Date.now(),
    });
    const { env, sqls } = fakeEnv(blob);
    const tags = await getTagVocabulary(env);
    expect(tags).toEqual(["work", "emoji-\u{1F600}"]);
    expect(sqls).toHaveLength(0); // fresh: served from cache, no scan
    expect(JSON.stringify(tags)).not.toContain("\\ud800");
  });

  it("oversized / array-form / over-count blobs read as nothing cached and rescan", async () => {
    for (const blob of [
      JSON.stringify({ tags: ["a"], rebuiltAt: Date.now(), pad: "x".repeat(17 * 1024 * 1024) }),
      JSON.stringify(["work"]),
      JSON.stringify({ tags: Array.from({ length: 100_001 }, (_, i) => `t${i}`), rebuiltAt: Date.now() }),
    ]) {
      const { env, sqls } = fakeEnv(blob, [{ value: "scanned" }, { value: "\ud800" }, { value: "y".repeat(600) }]);
      expect(await getTagVocabulary(env)).toEqual(["scanned"]);
      expect(sqls[0]).toContain("json_valid(entries.tags)");
      expect(sqls[0]).toContain("json_type(entries.tags) = 'array'");
    }
  });

  it("rememberTags admits only producer-shaped additions", async () => {
    const { env, kv } = fakeEnv(JSON.stringify({ tags: ["work"], rebuiltAt: Date.now() }));
    await rememberTags(env, ["new-tag", "\ud800bad", "z".repeat(513), ""]);
    const stored = JSON.parse(kv.get(TAG_VOCABULARY_KEY)!);
    expect(stored.tags).toEqual(["new-tag", "work"]);
  });
});
