/**
 * Brain210: the external chat/embedding response reader capped bytes
 * and decoded fatally, but nesting depth was unbounded -- a broken or
 * compromised upstream could nest an unknown field thousands deep
 * inside the byte budget and hand JSON.parse a stack-depth bomb.
 * Over-deep now rejects whole on both the streamed and no-stream
 * paths; brackets inside strings do not count, astral text intact.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { chatComplete } from "../../src/lib/ai";
import { DEFAULTS, type Config } from "../../src/config";
import { makeTestEnv } from "../helpers/make-env";

const EXTERNAL: Config = {
  ...DEFAULTS,
  CHAT_PROVIDER: "external",
  CHAT_API_BASE: "https://gw.example.test/v1",
  CHAT_MODEL: "nvidia/nemotron-3-ultra-550b-a55b",
};
const OPTS = {
  model: "@cf/meta/llama-4-scout-17b-16e-instruct",
  externalModel: "nvidia/nemotron-3-ultra-550b-a55b",
  messages: [{ role: "user", content: "hello" }],
  maxTokens: 80,
};
const env = () => makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
const nest = (n: number) => '{"x":'.repeat(n) + "1" + "}".repeat(n);
const bodyWith = (extra: string) =>
  `{"choices":[{"message":{"role":"assistant","content":"ok"}}],"extra":${extra}}`;

describe("external AI response depth face", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("clean body with astral text and brackets in strings passes", async () => {
    const body = JSON.stringify({
      choices: [{ message: { role: "assistant", content: 'party \u{1F389} [[{{" }' } }],
    });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response(body, { status: 200, headers: { "Content-Type": "application/json" } })));
    await expect(chatComplete(env(), EXTERNAL, OPTS)).resolves.toBe('party \u{1F389} [[{{" }');
  });

  it("over-deep unknown field rejects whole, at-cap nesting passes", async () => {
    // Root object is depth 1, so 64 more levels is 65 -- over the cap.
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response(bodyWith(nest(64)), { status: 200, headers: { "Content-Type": "application/json" } })));
    await expect(chatComplete(env(), EXTERNAL, OPTS)).rejects.toThrow(/nested too deep/);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response(bodyWith(nest(5000)), { status: 200, headers: { "Content-Type": "application/json" } })));
    await expect(chatComplete(env(), EXTERNAL, OPTS)).rejects.toThrow(/nested too deep/);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      new Response(bodyWith(nest(63)), { status: 200, headers: { "Content-Type": "application/json" } })));
    // At-cap passes the depth gate and is refused downstream for the
    // unknown top-level field instead -- not for nesting.
    await expect(chatComplete(env(), EXTERNAL, OPTS)).rejects.toThrow(/invalid_channel/);
  });

  it("array nesting counts too, and the no-stream path rejects over-deep", async () => {
    const deep = bodyWith("[".repeat(64) + "]".repeat(64));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true, status: 200, headers: new Headers(), body: null,
      arrayBuffer: async () => new TextEncoder().encode(deep).buffer,
    }));
    await expect(chatComplete(env(), EXTERNAL, OPTS)).rejects.toThrow(/nested too deep/);
  });
});
