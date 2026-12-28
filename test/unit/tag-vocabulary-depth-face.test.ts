/**
 * Brain216: parseCachedVocabulary capped the blob at 16Mi chars but not
 * its nesting -- a corrupt/hand-edited KV blob could nest an unknown
 * field thousands deep inside the char budget and hand JSON.parse a
 * depth bomb on every read, though the producer shape is two deep
 * (record > tags array).
 */
import { describe, it, expect } from "vitest";
import { getTagVocabulary, TAG_VOCABULARY_KEY } from "../../src/tags/vocabulary";
import type { Env } from "../../src/env";

function fakeEnv(blob: string, scanRows: unknown[] = []) {
  const kv = new Map<string, string>([[TAG_VOCABULARY_KEY, blob]]);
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
  return { env, sqls };
}

describe("tag vocabulary depth face (brain216)", () => {
  it("brackets inside tag strings do not count; astral tags served whole", async () => {
    const blob = JSON.stringify({
      tags: ["a[[[[[[[[[[", 'quote\\"[[', "emoji-\u{1F600}"],
      rebuiltAt: Date.now(),
    });
    const { env, sqls } = fakeEnv(blob);
    expect(await getTagVocabulary(env)).toEqual(["a[[[[[[[[[[", 'quote\\"[[', "emoji-\u{1F600}"]);
    expect(sqls).toHaveLength(0);
  });

  it("at-cap nesting still serves; over-deep unknown field reads as nothing cached", async () => {
    const atCap = `{"tags":["work"],"rebuiltAt":${Date.now()},"pad":${"[".repeat(7)}${"]".repeat(7)}}`;
    const a = fakeEnv(atCap);
    expect(await getTagVocabulary(a.env)).toEqual(["work"]);
    expect(a.sqls).toHaveLength(0);

    for (const n of [8, 2000]) {
      const deep = `{"tags":["work"],"rebuiltAt":${Date.now()},"pad":${"[".repeat(n)}${"]".repeat(n)}}`;
      const { env, sqls } = fakeEnv(deep, [{ value: "scanned" }]);
      expect(await getTagVocabulary(env)).toEqual(["scanned"]);
      expect(sqls.length).toBeGreaterThan(0);
    }
  });

  it("object-form deep nesting is rejected before parse too", async () => {
    const deep = `{"tags":["work"],"rebuiltAt":${Date.now()},"pad":${'{"a":'.repeat(100)}1${"}".repeat(100)}}`;
    const { env, sqls } = fakeEnv(deep, [{ value: "scanned" }]);
    expect(await getTagVocabulary(env)).toEqual(["scanned"]);
    expect(sqls.length).toBeGreaterThan(0);
  });
});
