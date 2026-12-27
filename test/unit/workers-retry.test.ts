import { describe, it, expect, vi } from "vitest";
import { chatComplete, embedMany, workersRetryDelayMs, jitterRetryDelayMs } from "../../src/lib/ai";
import { DEFAULTS } from "../../src/config";
import { makeTestEnv } from "../helpers/make-env";

// Brain blueprint body84: Workers AI faces retry transient env.AI.run
// failures (429/503 blips) like the external faces (body83); definitive
// errors fail closed immediately, never duplicated.
const OPTS = {
  model: "@cf/meta/llama-4-scout-17b-16e-instruct",
  externalModel: "nvidia/nemotron-3-ultra-550b-a55b",
  messages: [{ role: "user", content: "hello" }],
  maxTokens: 80,
};

function chatStream() {
  return new ReadableStream({
    start(c) {
      c.enqueue(new TextEncoder().encode('data: {"response":"ok"}\n\n'));
      c.enqueue(new TextEncoder().encode("data: [DONE]\n\n"));
      c.close();
    },
  });
}

describe("Workers AI transient retry (brain84)", () => {
  it("chat retries a 503 then returns the answer", async () => {
    const env = makeTestEnv();
    const run = vi.fn()
      .mockRejectedValueOnce(Object.assign(new Error("503 service unavailable"), { status: 503 }))
      .mockResolvedValueOnce(chatStream());
    (env as any).AI = { run };
    await expect(chatComplete(env, DEFAULTS, OPTS)).resolves.toBe("ok");
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("chat does not retry a definitive error", async () => {
    const env = makeTestEnv();
    const run = vi.fn().mockRejectedValue(new Error("400 invalid model"));
    (env as any).AI = { run };
    await expect(chatComplete(env, DEFAULTS, OPTS)).rejects.toThrow("400 invalid model");
    expect(run).toHaveBeenCalledTimes(1);
  });

  it("embeddings retry a rate limit then return vectors", async () => {
    const env = makeTestEnv();
    const run = vi.fn()
      .mockRejectedValueOnce(new Error("429 rate limit exceeded"))
      .mockResolvedValueOnce({ data: [new Array(384).fill(0.1)] });
    (env as any).AI = { run };
    const out = await embedMany(["hello brain"], env, DEFAULTS);
    expect(out).toHaveLength(1);
    expect(out[0]).toHaveLength(384);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("embeddings exhaust retries and still fail closed", async () => {
    const env = makeTestEnv();
    const run = vi.fn().mockRejectedValue(Object.assign(new Error("overloaded"), { code: 503 }));
    (env as any).AI = { run };
    await expect(embedMany(["hello brain"], env, DEFAULTS)).rejects.toThrow("overloaded");
    expect(run).toHaveBeenCalledTimes(3);
  });

  // Brain86: Workers retry honours the error's own retry hint, capped.
  it("retry delay honours hints with floor and cap", () => {
    expect(workersRetryDelayMs(new Error("503"), 1)).toBe(200);
    expect(workersRetryDelayMs(Object.assign(new Error("429"), { retryAfter: 2 }), 1)).toBe(2000);
    expect(workersRetryDelayMs(Object.assign(new Error("429"), { retryAfterMs: 60000 }), 1)).toBe(5000);
    expect(workersRetryDelayMs(Object.assign(new Error("429"), { retryAfter: -5 }), 2)).toBe(400);
    expect(workersRetryDelayMs(Object.assign(new Error("429"), { headers: new Headers({ "retry-after": "3" }) }), 1)).toBe(3000);
  });

  // Brain87: jitter spreads lockstep retries, never below the delay
  // (Retry-After honoured in full), bounded at +250ms.
  it("jitter only adds, bounded, garbage rand ignored", () => {
    expect(jitterRetryDelayMs(200, () => 0)).toBe(200);
    expect(jitterRetryDelayMs(200, () => 1)).toBe(300);
    expect(jitterRetryDelayMs(5000, () => 1)).toBe(5250);
    expect(jitterRetryDelayMs(2000, () => 0.5)).toBe(2125);
    expect(jitterRetryDelayMs(400, () => Number.NaN)).toBe(400);
    expect(jitterRetryDelayMs(400, () => 99)).toBe(600);
    expect(jitterRetryDelayMs(400, () => -1)).toBe(400);
  });

  // Brain88: string/plain-record retry hints honoured, garbage ignored.
  it("retry delay honours string and plain-record hints", () => {
    expect(workersRetryDelayMs(Object.assign(new Error("429"), { retryAfter: "2" }), 1)).toBe(2000);
    expect(workersRetryDelayMs(Object.assign(new Error("429"), { retry_after: "1.5" }), 1)).toBe(1500);
    expect(workersRetryDelayMs(Object.assign(new Error("429"), { retryAfterMs: "3000" }), 1)).toBe(3000);
    expect(workersRetryDelayMs(Object.assign(new Error("429"), { headers: { "Retry-After": "3" } }), 1)).toBe(3000);
    expect(workersRetryDelayMs(Object.assign(new Error("429"), { retryAfter: "soon" }), 2)).toBe(400);
    expect(workersRetryDelayMs(Object.assign(new Error("429"), { retryAfter: "-2" }), 2)).toBe(400);
    expect(workersRetryDelayMs(Object.assign(new Error("429"), { headers: { "retry-after": 3 } }), 1)).toBe(200);
  });
});
