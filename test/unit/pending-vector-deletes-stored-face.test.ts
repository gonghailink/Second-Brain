import { describe, expect, it, vi } from "vitest";
import {
  drainPendingVectorDeletes,
  parseStoredPendingVectorDeletes,
  persistPendingVectorDeletes,
} from "../../src/vectorize/batch";
import type { Env } from "../../src/env";

// Brain160: the pending vector-deletes KV blob was a bare JSON.parse cast —
// a string-form blob spread into characters on the next persist (queue
// destroyed, vectors orphaned), an object-form blob stuck the nightly
// drain forever, and one malformed entry threw every night.
describe("parseStoredPendingVectorDeletes (brain160)", () => {
  it("rebuilds only producer-shaped claims, salvaging the valid subset", () => {
    const clean = [
      { entryId: "e-🔥", vectorIds: ["v1", "v2"] },
      { entryId: "e2", vectorIds: ["v3"] },
    ];
    expect(parseStoredPendingVectorDeletes(JSON.stringify(clean))).toEqual(clean);
    expect(parseStoredPendingVectorDeletes(null)).toEqual([]);
    expect(parseStoredPendingVectorDeletes("")).toEqual([]);
    // String/object/number/corrupt forms hold no salvageable claim.
    expect(parseStoredPendingVectorDeletes(JSON.stringify("e1"))).toEqual([]);
    expect(parseStoredPendingVectorDeletes(JSON.stringify({ entryId: "e1", vectorIds: ["v1"] }))).toEqual([]);
    expect(parseStoredPendingVectorDeletes("42")).toEqual([]);
    expect(parseStoredPendingVectorDeletes("{corrupt")).toEqual([]);
    // Malformed entries/ids drop out; valid claims survive, duplicates merge.
    expect(parseStoredPendingVectorDeletes(JSON.stringify([
      { entryId: "e1", vectorIds: ["v1", 7, "", "\ud800", "v1", "x".repeat(2000)] },
      { entryId: "e1", vectorIds: ["v2"] },
      { entryId: 9, vectorIds: ["v9"] },
      { entryId: "e2", vectorIds: "v3" },
      { entryId: "e3", vectorIds: [] },
      "junk",
      null,
    ]))).toEqual([{ entryId: "e1", vectorIds: ["v1", "v2"] }]);
    // Oversized blob is unverifiable: null, preserve unread.
    expect(parseStoredPendingVectorDeletes(" ".repeat(8 * 1024 * 1024 + 1))).toBeNull();
  });

  it("persist/drain never destroy or stick on a polluted queue", async () => {
    const kv = new Map<string, string>();
    const deleted: string[][] = [];
    const env = {
      OAUTH_KV: {
        get: async (k: string) => kv.get(k) ?? null,
        put: async (k: string, v: string) => { kv.set(k, v); },
        delete: async (k: string) => { kv.delete(k); },
      },
      VECTORIZE: {
        getByIds: async (ids: string[]) => ids.map((id) => ({ id, metadata: { parentId: "e1" } })),
        deleteByIds: async (ids: string[]) => { deleted.push(ids); },
      },
    } as unknown as Env;
    const key = "vectorize:pending-deletes";
    vi.spyOn(console, "error").mockImplementation(() => {});

    // String-form blob: persist queues the new batch cleanly, no char spread.
    kv.set(key, JSON.stringify("polluted"));
    await persistPendingVectorDeletes(env, [{ entryId: "e1", vectorIds: ["v1"] }]);
    expect(JSON.parse(kv.get(key)!)).toEqual([{ entryId: "e1", vectorIds: ["v1"] }]);

    // Drain deletes the owned vector and clears the key.
    await drainPendingVectorDeletes(env);
    expect(deleted).toEqual([["v1"]]);
    expect(kv.has(key)).toBe(false);

    // Object-form blob: drain clears the stuck key instead of retrying nightly.
    kv.set(key, JSON.stringify({ entryId: "e1", vectorIds: ["v1"] }));
    await drainPendingVectorDeletes(env);
    expect(kv.has(key)).toBe(false);
    expect(deleted).toEqual([["v1"]]);

    // Oversized blob: persist and drain preserve it untouched.
    const big = " ".repeat(8 * 1024 * 1024 + 1);
    kv.set(key, big);
    await persistPendingVectorDeletes(env, [{ entryId: "e1", vectorIds: ["v2"] }]);
    expect(kv.get(key)).toBe(big);
    await drainPendingVectorDeletes(env);
    expect(kv.get(key)).toBe(big);
    vi.restoreAllMocks();
  });
});
