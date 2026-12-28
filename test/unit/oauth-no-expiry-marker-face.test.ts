/**
 * Brain175: the OAuth no-expiry completion marker was read by bare
 * truthiness — any planted non-empty value latched the migration done
 * forever and pre-4.0.4 records kept their expiries. Only the two
 * producer shapes count as done; anything else reruns the idempotent
 * pass, which rewrites the marker clean.
 */
import { beforeEach, describe, expect, it } from "vitest";
import {
  MAX_FAILED_RUNS,
  OAUTH_NO_EXPIRY_MIGRATION_KEY,
  ensureOAuthNoExpiryMigration,
  parseStoredMigrationMarker,
  resetOAuthNoExpiryMigrationLatch,
} from "../../src/oauth/no-expiry-migration";
import type { Env } from "../../src/env";

const NOW = 1_798_426_428_000;

describe("parseStoredMigrationMarker", () => {
  it("accepts both producer shapes, astral leftover key intact", () => {
    expect(parseStoredMigrationMarker(JSON.stringify({ at: NOW - 1000, clients: 3, grants: 2 }), NOW)).toBe(true);
    expect(parseStoredMigrationMarker(JSON.stringify({ at: NOW, clients: 0, grants: 0 }), NOW)).toBe(true);
    const gaveUp = JSON.stringify({
      at: NOW - 1000, gaveUp: true, attempts: MAX_FAILED_RUNS,
      leftoverKeys: ["grant:u1:g1", "client:🧠-astral"],
    });
    expect(parseStoredMigrationMarker(gaveUp, NOW)).toBe(true);
    expect(gaveUp).not.toContain("\ufffd");
  });

  it("rejects planted markers of every shape", () => {
    const bad: (string | null)[] = [
      null, "", "x", "1", "true", "{}", "[]", "null", '"done"',
      JSON.stringify({ at: NOW + 86_400_000, clients: 0, grants: 0 }), // future
      JSON.stringify({ at: 0, clients: 0, grants: 0 }),
      JSON.stringify({ at: NOW, clients: -1, grants: 0 }),
      JSON.stringify({ at: NOW, clients: 1.5, grants: 0 }),
      JSON.stringify({ at: NOW, clients: 0 }), // missing grants
      JSON.stringify({ at: NOW, clients: 0, grants: 0, gaveUp: true }), // ghost key
      JSON.stringify({ at: NOW, gaveUp: false, attempts: MAX_FAILED_RUNS, leftoverKeys: [] }),
      JSON.stringify({ at: NOW, gaveUp: true, attempts: 1, leftoverKeys: [] }),
      JSON.stringify({ at: NOW, gaveUp: true, attempts: MAX_FAILED_RUNS, leftoverKeys: ["x".repeat(513)] }),
      JSON.stringify({ at: NOW, gaveUp: true, attempts: MAX_FAILED_RUNS, leftoverKeys: ["bad\ud800key"] }),
      JSON.stringify({ at: NOW, gaveUp: true, attempts: MAX_FAILED_RUNS, leftoverKeys: Array(21).fill("grant:u:g") }),
      "x".repeat(8193),
    ];
    for (const raw of bad) expect(parseStoredMigrationMarker(raw, NOW)).toBe(false);
  });
});

function makeEnv(seed: Record<string, { value: string; expiration?: number }>) {
  const store = new Map(Object.entries(seed));
  let lists = 0;
  const kv = {
    async get(key: string) { return store.get(key)?.value ?? null; },
    async put(key: string, value: string) { store.set(key, { value: String(value) }); },
    async delete(key: string) { store.delete(key); },
    async list(opts: { prefix?: string } = {}) {
      lists++;
      const keys = [...store.keys()]
        .filter(k => !opts.prefix || k.startsWith(opts.prefix))
        .sort()
        .map(name => ({ name, ...(store.get(name)!.expiration !== undefined ? { expiration: store.get(name)!.expiration } : {}) }));
      return { keys, list_complete: true, cacheStatus: null };
    },
  };
  return { env: { OAUTH_KV: kv } as unknown as Env, store, lists: () => lists };
}

describe("ensureOAuthNoExpiryMigration marker face", () => {
  beforeEach(() => resetOAuthNoExpiryMigrationLatch());

  it("a planted marker does not latch done: the pass runs and rewrites it clean", async () => {
    const exp = Math.floor(Date.now() / 1000) + 86_400;
    const { env, store } = makeEnv({
      [OAUTH_NO_EXPIRY_MIGRATION_KEY]: { value: "x" },
      "client:abc": { value: JSON.stringify({ client_id: "abc" }), expiration: exp },
    });
    await ensureOAuthNoExpiryMigration(env);
    // Client rewritten without expiration; marker now producer-shaped.
    expect(store.get("client:abc")!.expiration).toBeUndefined();
    const marker = store.get(OAUTH_NO_EXPIRY_MIGRATION_KEY)!.value;
    expect(parseStoredMigrationMarker(marker)).toBe(true);
    expect(JSON.parse(marker)).toMatchObject({ clients: 1, grants: 0 });
  });

  it("a clean producer marker still short-circuits without scanning", async () => {
    const { env, lists } = makeEnv({
      [OAUTH_NO_EXPIRY_MIGRATION_KEY]: { value: JSON.stringify({ at: Date.now() - 1000, clients: 1, grants: 1 }) },
      "client:abc": { value: "{}", expiration: Math.floor(Date.now() / 1000) + 86_400 },
    });
    await ensureOAuthNoExpiryMigration(env);
    expect(lists()).toBe(0);
  });
});
