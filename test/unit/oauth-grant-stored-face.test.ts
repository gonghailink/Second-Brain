/**
 * Brain199: the OAuth grant blob was a bare unbounded JSON.parse cast — an
 * array passed, and a string/object expiresAt compared greater than now, so
 * a corrupt record was rewritten permanent instead of left to lapse.
 */
import { describe, expect, it } from "vitest";
import {
  migrateOAuthRecordsToNoExpiry,
  parseStoredOAuthGrant,
} from "../../src/oauth/no-expiry-migration";
import type { Env } from "../../src/env";

const NOW = 1_798_426_428_000;
const NOW_SEC = Math.floor(NOW / 1000);

describe("parseStoredOAuthGrant", () => {
  it("accepts the producer shape, other fields and astral text intact", () => {
    const raw = JSON.stringify({
      id: "g1", userId: "u1", clientId: "c1", scope: ["read"],
      metadata: { label: "🧠 brain" },
      expiresAt: NOW_SEC + 86_400, refreshTokenId: "rt-1",
      previousRefreshTokenId: null,
    });
    const grant = parseStoredOAuthGrant(raw, NOW);
    expect(grant?.expiresAt).toBe(NOW_SEC + 86_400);
    expect(grant?.refreshTokenId).toBe("rt-1");
    expect((grant?.metadata as { label: string }).label).toBe("🧠 brain");
    expect(raw).not.toContain("\ufffd");
    // Auth-code window shape: no expiresAt yet.
    expect(parseStoredOAuthGrant(JSON.stringify({ id: "g2" }), NOW)).not.toBeNull();
  });

  it("rejects corrupt shapes that used to read as future grants", () => {
    const bad: string[] = [
      "", "null", "[]", '"grant"', "42", "{corrupt",
      JSON.stringify({ expiresAt: String(NOW_SEC + 86_400) }),
      JSON.stringify({ expiresAt: { valueOf: NOW_SEC + 86_400 } }),
      JSON.stringify({ expiresAt: NOW_SEC + 400 * 86_400 }),
      JSON.stringify({ expiresAt: 0 }),
      JSON.stringify({ expiresAt: NOW_SEC + 0.5 }),
      JSON.stringify({ expiresAt: NOW_SEC + 86_400, refreshTokenId: 42 }),
      JSON.stringify({ expiresAt: NOW_SEC + 86_400, refreshTokenId: "bad\ud800id" }),
      JSON.stringify({ expiresAt: NOW_SEC + 86_400, metadata: { label: "bad\ufffd" } }),
      JSON.stringify({ expiresAt: NOW_SEC + 86_400, blob: "x".repeat(300_000) }),
    ];
    for (const raw of bad) expect(parseStoredOAuthGrant(raw, NOW)).toBeNull();
  });

  it("migration leaves a corrupt grant to lapse, rewrites a clean one permanent", async () => {
    const store = new Map<string, { value: string; expiration?: number }>([
      ["grant:u1:bad", {
        value: JSON.stringify({ expiresAt: String(NOW_SEC + 86_400), refreshTokenId: "rt-bad" }),
        expiration: NOW_SEC + 86_400,
      }],
      ["grant:u1:good", {
        value: JSON.stringify({
          id: "good", expiresAt: NOW_SEC + 86_400, refreshTokenId: "rt-good",
          metadata: { label: "🧠" },
        }),
        expiration: NOW_SEC + 86_400,
      }],
    ]);
    const kv = {
      async get(key: string) { return store.get(key)?.value ?? null; },
      async put(key: string, value: string) { store.set(key, { value: String(value) }); },
      async list(opts: { prefix?: string } = {}) {
        const keys = [...store.keys()]
          .filter(k => !opts.prefix || k.startsWith(opts.prefix))
          .sort()
          .map(name => ({ name, ...(store.get(name)!.expiration !== undefined ? { expiration: store.get(name)!.expiration } : {}) }));
        return { keys, list_complete: true, cacheStatus: null };
      },
    };
    const result = await migrateOAuthRecordsToNoExpiry({ OAUTH_KV: kv } as unknown as Env, NOW);
    expect(result.grants).toBe(1);
    expect(store.get("grant:u1:bad")!.expiration).toBe(NOW_SEC + 86_400);
    expect(store.get("grant:u1:good")!.expiration).toBeUndefined();
    const good = JSON.parse(store.get("grant:u1:good")!.value);
    expect(good.expiresAt).toBeUndefined();
    expect(good.refreshTokenId).toBe("rt-good");
    expect(good.metadata.label).toBe("🧠");
  });
});
