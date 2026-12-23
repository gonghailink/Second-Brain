/**
 * Tag vocabulary rebuild single-flight.
 *
 * The rebuild is a full `json_each` scan (~100k D1 rows read on a 20k-entry
 * brain). The /tags brake bounds one identity to 60/min, but in the aged-out
 * window every identity that reads before a refresh lands used to schedule
 * its own scan — N members, N concurrent full scans against the D1 free-tier
 * survival line. One rebuild per isolate at a time; stale readers keep
 * serving the last good list, cold readers wait and re-check.
 */
import { describe, it, expect } from "vitest";
import { getTagVocabulary, tagVocabularyKey } from "../../src/tags/vocabulary";
import type { Identity } from "../../src/lib/identity";
import type { Env } from "../../src/env";

const TAGS: Record<string, string[]> = {
  "ws-a": ["alpha"],
  "ws-b": ["beta"],
  "ws-co": ["shared"],
  "": ["legacy"],
};

function identity(personal: string): Identity {
  return {
    userId: `u-${personal}`,
    role: "member",
    personalWorkspaceId: personal,
    companyWorkspaceIds: ["ws-co"],
    defaultShare: "",
  } as Identity;
}

function makeCtx() {
  const pending: Promise<unknown>[] = [];
  return {
    waitUntil: (p: Promise<unknown>) => { pending.push(p); },
    passThroughOnException: () => {},
    props: {},
    settle: async () => { await Promise.allSettled(pending.splice(0)); },
  } as unknown as ExecutionContext & { settle: () => Promise<void> };
}

function harness(staleWorkspaces: string[]) {
  const kv = new Map<string, string>();
  for (const w of staleWorkspaces) {
    kv.set(tagVocabularyKey(w), JSON.stringify({ tags: ["stale-tag"], rebuiltAt: 1 }));
  }
  let scans = 0;
  let active = 0;
  let maxActive = 0;
  const DB = {
    prepare(sql: string) {
      const run = async (ids: string[]) => {
        scans++;
        active++;
        maxActive = Math.max(maxActive, active);
        // Hold the scan open so a second concurrent rebuild would overlap.
        await new Promise(r => setTimeout(r, 25));
        active--;
        const wanted = ids.length ? ids : Object.keys(TAGS);
        return {
          results: wanted.flatMap(w => (TAGS[w] ?? []).map(value => ({ workspace_id: w, value }))),
        };
      };
      return {
        bind: (...ids: string[]) => ({ all: () => run(ids) }),
        all: () => run([]),
      };
    },
  };
  const OAUTH_KV = {
    // Bulk form returns a Map, matching real KV (readCaches relies on it).
    get: async (k: string | string[]) =>
      Array.isArray(k)
        ? new Map(k.map((key) => [key, kv.get(key) ?? null]))
        : kv.get(k) ?? null,
    put: async (k: string, v: string) => { kv.set(k, v); },
  };
  return {
    env: { DB, OAUTH_KV } as unknown as Env,
    kv,
    scans: () => scans,
    maxActive: () => maxActive,
  };
}

describe("tag vocabulary rebuild is single-flight per isolate", () => {
  it("two members in the aged-out window schedule one scan, not one each", async () => {
    const h = harness(["ws-a", "ws-b", "ws-co"]);
    const ctx = makeCtx();

    const [a, b] = await Promise.all([
      getTagVocabulary(h.env, ctx, identity("ws-a")),
      getTagVocabulary(h.env, ctx, identity("ws-b")),
    ]);
    // Both serve the last good list immediately; the rebuild runs behind.
    expect(a).toContain("stale-tag");
    expect(b).toContain("stale-tag");
    await ctx.settle();

    expect(h.maxActive()).toBe(1);
    expect(h.scans()).toBe(1);

    // Whichever workspace the one scan did not cover is still stale, and the
    // next read refreshes it — sequentially, not by piling on.
    const ctx2 = makeCtx();
    await getTagVocabulary(h.env, ctx2, identity("ws-a"));
    await getTagVocabulary(h.env, ctx2, identity("ws-b"));
    await ctx2.settle();
    expect(h.maxActive()).toBe(1);
    const freshA = JSON.parse(h.kv.get(tagVocabularyKey("ws-a"))!);
    const freshB = JSON.parse(h.kv.get(tagVocabularyKey("ws-b"))!);
    expect(freshA.tags).toContain("alpha");
    expect(freshB.tags).toContain("beta");
  });

  it("concurrent cold reads answer correctly without concurrent scans", async () => {
    const h = harness([]);
    const [a, b] = await Promise.all([
      getTagVocabulary(h.env, undefined, identity("ws-a")),
      getTagVocabulary(h.env, undefined, identity("ws-b")),
    ]);
    expect(a).toEqual(["alpha", "shared"]);
    expect(b).toEqual(["beta", "shared"]);
    expect(h.maxActive()).toBe(1);
  });

  it("concurrent cold reads from one identity share a single scan", async () => {
    const h = harness([]);
    const [a, b] = await Promise.all([
      getTagVocabulary(h.env, undefined, identity("ws-a")),
      getTagVocabulary(h.env, undefined, identity("ws-a")),
    ]);
    expect(a).toEqual(["alpha", "shared"]);
    expect(b).toEqual(["alpha", "shared"]);
    expect(h.scans()).toBe(1);
  });
});
