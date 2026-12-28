import { describe, it, expect } from "vitest";
import {
  resolveConfig, readConfigSnapshot, validateConfigPatch, parseStoredConfigBlob,
  DEFAULTS, CONFIG_KEY,
} from "../../src/config";
import { makeTestEnv, makeMemoryKV } from "../helpers/make-env";

// Brain163: a planted prototype-chain key ("constructor"/"__proto__") used
// to pass `key in DEFAULTS`, crash coerce on RULES[key] outside the parse
// try/catch, and take resolveConfig down instead of degrading to defaults.
describe("config stored blob face (brain163)", () => {
  function envWith(raw: string) {
    const kv = makeMemoryKV();
    const env = makeTestEnv(undefined, { OAUTH_KV: kv });
    return { env, seed: () => kv.put(CONFIG_KEY, raw) };
  }

  it("prototype-chain and ghost keys degrade, clean overrides still apply", async () => {
    const { env, seed } = envWith(
      '{"constructor":1,"__proto__":{"polluted":true},"toString":"x","NOT_A_SETTING":2,"RECENCY_FLOOR":0.4}',
    );
    await seed();
    const { config, overrides } = await readConfigSnapshot(env);
    expect(config.RECENCY_FLOOR).toBe(0.4);
    expect(config.MMR_LAMBDA).toBe(DEFAULTS.MMR_LAMBDA);
    expect(overrides).toEqual({ RECENCY_FLOOR: 0.4 });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("unbounded / malformed values are dropped per key, never echoed", async () => {
    const { env, seed } = envWith(JSON.stringify({
      RECENCY_FLOOR: { nested: true },
      MMR_LAMBDA: [0.5],
      GRAPH_MAX_HOPS: null,
      TIMEZONE: "x".repeat(5000),
      PUSH_CONTACT: "https://example.com/\ud800",
      UI_LANGUAGE: "zh",
    }));
    await seed();
    const { config, overrides } = await readConfigSnapshot(env);
    expect(config.RECENCY_FLOOR).toBe(DEFAULTS.RECENCY_FLOOR);
    expect(config.TIMEZONE).toBe(DEFAULTS.TIMEZONE);
    expect(config.UI_LANGUAGE).toBe("zh");
    expect(overrides).toEqual({ UI_LANGUAGE: "zh" });
    expect(JSON.stringify(overrides)).not.toContain("\ufffd");
  });

  it("oversized / non-record blobs read as pure defaults", async () => {
    for (const raw of [" ".repeat(64 * 1024 + 1), '"RECENCY_FLOOR"', "[1,2]", "42", "{bad"]) {
      const { env, seed } = envWith(raw);
      await seed();
      expect(await resolveConfig(env)).toEqual({ ...DEFAULTS });
    }
    expect(parseStoredConfigBlob('{"RECENCY_FLOOR":0.4}')).toEqual({ RECENCY_FLOOR: 0.4 });
  });

  it("patch validation rejects prototype-chain keys by name, clean patch passes", () => {
    expect(validateConfigPatch({ constructor: 1 })).toContain("not a known setting");
    expect(validateConfigPatch(JSON.parse('{"__proto__":1}'))).toContain("not a known setting");
    expect(validateConfigPatch({ RECENCY_FLOOR: 0.4 })).toBeNull();
  });
});
