import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Env } from "../../src/env";
import {
  buildStandingCache, resetStandingIsolateState, standingKvKey, type StandingCacheConfig,
} from "../../src/standing/cache";
import { encodeVector, parseStandingCache } from "../../src/standing/codec";
import { makeSqliteD1, type SqliteD1 } from "../helpers/sqlite-d1";
import { makeTestEnv } from "../helpers/make-env";

// Brain151: standing build rows and the KV cache blob were bare casts.
// A corrupt tags column threw the whole build, a string-form vector_ids
// iterated as characters into getByIds, a space-variant hold tag slipped
// past NOT_HELD_SQL, and a polluted KV blob (builtAt Infinity, bad vecs)
// read as a never-stale cache that threw at fire time.
const cfg: StandingCacheConfig = { STANDING_MAX: 50, EMBEDDING_MODEL: "m", EMBEDDING_DIM: 2 };
const NOW = 1_800_000_000_000;

function withValidityColumns(d: SqliteD1): SqliteD1 {
  d.db.prepare(`ALTER TABLE entries ADD COLUMN valid_from INTEGER`).run();
  d.db.prepare(`ALTER TABLE entries ADD COLUMN valid_until INTEGER`).run();
  return d;
}

function insertRaw(sqlite: SqliteD1, id: string, tags: string, vectorIds: string, createdAt = NOW - 1000): void {
  sqlite.db.prepare(
    `INSERT INTO entries (id, content, tags, source, created_at, vector_ids, workspace_id)
     VALUES (?, 'memory', ?, 'api', ?, ?, 'ws-a')`,
  ).bind(id, tags, createdAt, vectorIds).run();
}

describe("standing stored face (brain151)", () => {
  let sqlite: SqliteD1;
  beforeEach(() => { sqlite = withValidityColumns(makeSqliteD1()); resetStandingIsolateState(); });

  it("skips polluted rows whole and keeps the clean standing row", async () => {
    insertRaw(sqlite, "clean", JSON.stringify(["standing:active", "project:Alpha", "project:bad slug!", "project:alpha"]),
      JSON.stringify(["clean"]), NOW - 5000);
    // Corrupt tags matching the SQL substring pre-filter: used to throw the build.
    insertRaw(sqlite, "corrupt", '["standing:active",', JSON.stringify(["corrupt"]), NOW - 4000);
    // String-form tags: used to crash projectsOf (string has no filter).
    insertRaw(sqlite, "stringform", '"standing:active"', JSON.stringify(["stringform"]), NOW - 3000);
    // Space-padded hold tag: heldReason trims/recognizes, NOT_HELD_SQL exact substring did not.
    insertRaw(sqlite, "held-space", JSON.stringify(["standing:active", " quarantine:instruction "]),
      JSON.stringify(["held-space"]), NOW - 2000);
    // Future row must not enter the cache.
    insertRaw(sqlite, "future", JSON.stringify(["standing:active"]), JSON.stringify(["future"]), NOW + 3_600_000);
    // String-form vector_ids: used to send single characters to getByIds;
    // a known vector still serves the row.
    insertRaw(sqlite, "known-only", JSON.stringify(["standing:active"]), '"known-only"', NOW - 1000);

    const calls: string[][] = [];
    const vectorize = {
      getByIds: vi.fn(async (ids: string[]) => {
        calls.push(ids);
        return ids.filter(id => id === "clean").map(id => ({ id, values: [1, 0] }));
      }),
    } as unknown as VectorizeIndex;
    const store = new Map<string, unknown>();
    const kv = {
      get: vi.fn(async (k: string | string[]) => Array.isArray(k)
        ? new Map(k.map(key => [key, store.get(key) ?? null]))
        : store.get(k) ?? null),
      put: vi.fn(async (k: string, v: string) => { store.set(k, JSON.parse(v)); }),
    } as unknown as KVNamespace;
    const env: Env = makeTestEnv(undefined, { DB: sqlite.db as unknown as D1Database, VECTORIZE: vectorize, OAUTH_KV: kv });

    const cache = await buildStandingCache(env, cfg, "ws-a",
      [{ id: "known-only", vector: [0, 1] }, { id: "clean", vector: [9] }], { now: NOW });
    expect(cache.items.map(i => i.id)).toEqual(["clean", "known-only"]);
    // Slug grammar + dedupe: "Alpha" lowercases to alpha, bad slug drops.
    expect(cache.items[0].projects).toEqual(["alpha"]);
    // Wrong-dim known vector for clean was ignored; fetched [1,0] used.
    expect(cache.items[0].vecs).toEqual([encodeVector([1, 0])]);
    expect(cache.items[1].vecs).toEqual([encodeVector([0, 1])]);
    // No single-character chunk ids ever reached Vectorize.
    expect(calls.flat()).toEqual(["clean"]);
    expect(JSON.stringify(cache)).not.toContain("\uFFFD");
    // The written blob round-trips through the rebuilt codec read.
    expect(parseStandingCache(store.get(standingKvKey("ws-a")), { model: "m", dim: 2 })?.items.map(i => i.id))
      .toEqual(["clean", "known-only"]);
  });

  it("rebuilds a polluted KV blob to producer shape", () => {
    const good = { id: "good", projects: ["alpha", "bad slug!", "alpha"], createdAt: 5, vecs: [encodeVector([1, 0])] };
    const parsed = parseStandingCache({
      v: 1, model: "m", dim: 2, builtAt: 1000, retryAt: Infinity, extra: "drop",
      items: [
        good,
        { ...good }, // duplicate id
        { id: "bad\uD800id", projects: [], createdAt: 5, vecs: [encodeVector([1, 0])] },
        { id: "badvec", projects: [], createdAt: 5, vecs: ["QQ=="] }, // 1 byte, not dim float32s
        { id: "nanvec", projects: [], createdAt: 5, vecs: [encodeVector([NaN, 0])] },
        { id: "future-created", projects: [], createdAt: -1, vecs: [encodeVector([1, 0])] },
        { id: "novecs", projects: [], createdAt: 5, vecs: [] },
        "junk",
      ],
    }, { model: "m", dim: 2 });
    expect(parsed?.items).toEqual([{ id: "good", projects: ["alpha"], createdAt: 5, vecs: [encodeVector([1, 0])] }]);
    expect(parsed?.retryAt).toBeUndefined();
    expect(parsed).not.toHaveProperty("extra");
    // Unverifiable headers are no cache (never-stale Infinity builtAt).
    expect(parseStandingCache({ v: 1, model: "m", dim: 2, builtAt: Infinity, items: [] }, { model: "m", dim: 2 })).toBeNull();
    expect(parseStandingCache({ v: 1, model: "m", dim: 2, builtAt: 1.5, items: [] }, { model: "m", dim: 2 })).toBeNull();
    expect(parseStandingCache([], { model: "m", dim: 2 })).toBeNull();
  });
});
