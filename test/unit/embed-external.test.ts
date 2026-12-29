import { describe, it, expect, vi, afterEach } from "vitest";
import { embed, embedMany } from "../../src/lib/ai";
import { DEFAULTS, type Config } from "../../src/config";
import { makeTestEnv } from "../helpers/make-env";

// Fork patch #3: the external embeddings path. Config points embedMany at an
// OpenAI-compatible /embeddings endpoint (gw /v1 → NVIDIA NIM) whose model
// emits more dimensions than Vectorize stores, so every returned vector is
// truncated to EMBEDDING_DIM and re-normalized before it leaves ai.ts.
const EXTERNAL: Config = {
  ...DEFAULTS,
  EMBEDDING_PROVIDER: "external",
  EMBEDDING_MODEL: "nvidia/nemotron-3.5-embed-8b",
  EMBEDDING_API_BASE: "https://gw.example.test/v1",
  EMBEDDING_DIM: 2,
};

type Row = { index: number; embedding: number[] };

function stubEmbeddingsFetch(rows: Row[] | ((input: string[]) => Row[])) {
  const fn = vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? "{}"));
    const data = typeof rows === "function" ? rows(body.input as string[]) : rows;
    return new Response(JSON.stringify({ data }), { status: 200, headers: { "Content-Type": "application/json" } });
  });
  vi.stubGlobal("fetch", fn);
  return fn;
}

describe("embedMany() external provider (fork patch #3)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("truncates each returned vector to EMBEDDING_DIM and re-normalizes it to unit length", async () => {
    stubEmbeddingsFetch([{ index: 0, embedding: [3, 4, 99, 99] }]);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    const [vector] = await embedMany(["a"], env, EXTERNAL);
    expect(vector).toHaveLength(2);
    expect(vector[0]).toBeCloseTo(0.6);
    expect(vector[1]).toBeCloseTo(0.8);
    expect(Math.hypot(...vector)).toBeCloseTo(1);
  });

  it("matches response rows back to the batch by index, not by arrival order", async () => {
    stubEmbeddingsFetch([
      { index: 1, embedding: [0, 7, 0] },
      { index: 0, embedding: [7, 0, 0] },
    ]);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    const vectors = await embedMany(["a", "b"], env, EXTERNAL);
    expect(vectors).toEqual([[1, 0], [0, 1]]);
  });

  it("throws when the endpoint returns fewer vectors than the batch", async () => {
    stubEmbeddingsFetch([{ index: 0, embedding: [1, 0, 0] }]);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    await expect(embedMany(["a", "b"], env, EXTERNAL)).rejects.toThrow("embedMany: expected 2 vectors, got 1");
  });

  it("throws when the endpoint answers with an HTTP error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 503 })));
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    await expect(embedMany(["a"], env, EXTERNAL)).rejects.toThrow("embedMany: external embeddings endpoint returned HTTP 503");
  });

  it("sends model, input, input_type and the bearer key to {EMBEDDING_API_BASE}/embeddings", async () => {
    const fetchMock = stubEmbeddingsFetch([{ index: 0, embedding: [1, 0, 0] }]);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    await embed("hello", env, EXTERNAL);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://gw.example.test/v1/embeddings");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual(expect.objectContaining({ Authorization: "Bearer test-key" }));
    expect(JSON.parse(String(init.body))).toEqual({
      model: "nvidia/nemotron-3.5-embed-8b",
      input: ["hello"],
      input_type: "passage",
      encoding_format: "float",
    });
  });

  it("forwards kind as input_type, for embed() and embedMany() alike", async () => {
    const fetchMock = stubEmbeddingsFetch(input => input.map((_, i) => ({ index: i, embedding: [1, 0, 0] })));
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    await embed("q", env, EXTERNAL, "query");
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body)).input_type).toBe("query");
    await embedMany(["q1", "q2"], env, EXTERNAL, "query");
    expect(JSON.parse(String(fetchMock.mock.calls[1][1].body)).input_type).toBe("query");
  });

  it("throws before any fetch when EMBEDDING_API_KEY is not set", async () => {
    const fetchMock = stubEmbeddingsFetch([]);
    const env = makeTestEnv();
    await expect(embedMany(["a"], env, EXTERNAL)).rejects.toThrow(/EMBEDDING_API_KEY/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("batches external calls at 25 texts per call", async () => {
    const fetchMock = stubEmbeddingsFetch(input => input.map((_, i) => ({ index: i, embedding: [1, 0, 0] })));
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    const texts = Array.from({ length: 30 }, (_, i) => `t${i}`);
    const vectors = await embedMany(texts, env, EXTERNAL);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(vectors).toHaveLength(30);
  });

  it("refuses an oversized external embeddings response instead of buffering it whole", async () => {
    const huge = JSON.stringify({ data: [{ index: 0, embedding: [1, 0], pad: "x".repeat(17 * 1024 * 1024) }] });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(huge, { status: 200, headers: { "Content-Type": "application/json" } })));
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    await expect(embedMany(["a"], env, EXTERNAL)).rejects.toThrow(/too large/);
  });

  it("fails closed on duplicate or out-of-range response indices", async () => {
    stubEmbeddingsFetch([{ index: 0, embedding: [1, 0] }, { index: 0, embedding: [0, 1] }]);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    await expect(embedMany(["a", "b"], env, EXTERNAL)).rejects.toThrow(/duplicate or out-of-range/);
    stubEmbeddingsFetch([{ index: 2, embedding: [1, 0] }]);
    await expect(embedMany(["a"], env, EXTERNAL)).rejects.toThrow(/duplicate or out-of-range/);
  });

  it("fails closed on non-finite embedding components", async () => {
    stubEmbeddingsFetch([{ index: 0, embedding: [Number.NaN, 0] }]);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    await expect(embedMany(["a"], env, EXTERNAL)).rejects.toThrow(/finite embedding/);
  });

  it("fails closed when an external vector is shorter than EMBEDDING_DIM", async () => {
    stubEmbeddingsFetch([{ index: 0, embedding: [1] }]);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    await expect(embedMany(["a"], env, EXTERNAL)).rejects.toThrow(/finite embedding/);
  });

  it("renormalizes huge and tiny finite components without overflow or underflow", async () => {
    stubEmbeddingsFetch([{ index: 0, embedding: [1.5e308, 2e307] }]);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    const [huge] = await embedMany(["a"], env, EXTERNAL);
    expect(Math.hypot(...huge)).toBeCloseTo(1);
    expect(huge[0]).toBeGreaterThan(0.99);
    stubEmbeddingsFetch([{ index: 0, embedding: [3e-200, 4e-200] }]);
    const [tiny] = await embedMany(["a"], env, EXTERNAL);
    expect(tiny[0]).toBeCloseTo(0.6);
    expect(tiny[1]).toBeCloseTo(0.8);
  });

  it("fails closed on inconsistent Workers AI vector dimensions", async () => {
    const env = makeTestEnv(undefined, {});
    env.AI.run = vi.fn().mockResolvedValue({ data: [[1, 0], [1]] });
    await expect(embedMany(["a", "b"], env, { ...EXTERNAL, EMBEDDING_MODEL: "@cf/baai/bge-m3" })).rejects.toThrow(/inconsistent vector dimension/);
  });

  it("keeps the Workers AI path for a @cf/ model even when the provider is external", async () => {
    const fetchMock = stubEmbeddingsFetch([]);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    env.AI.run = vi.fn().mockResolvedValue({ data: [[1, 0]] });
    const vectors = await embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_MODEL: "@cf/baai/bge-m3" });
    expect(vi.mocked(env.AI.run).mock.calls).toHaveLength(1);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(vectors).toEqual([[1, 0]]);
  });

  it("fails closed when the Workers AI embedding call itself hangs (body18)", async () => {
    vi.useFakeTimers();
    try {
      const env = makeTestEnv(undefined, {});
      env.AI.run = vi.fn().mockImplementation(() => new Promise(() => {}));
      const pending = embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_MODEL: "@cf/baai/bge-m3" });
      const assertion = expect(pending).rejects.toThrow(/Workers AI call timed out/);
      await vi.advanceTimersByTimeAsync(60000);
      await assertion;
    } finally {
      vi.useRealTimers();
    }
  });

  it("fails closed when Workers AI dimension does not match EMBEDDING_DIM", async () => {
    const env = makeTestEnv(undefined, {});
    env.AI.run = vi.fn().mockResolvedValue({ data: [[1, 0, 0]] });
    await expect(embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_MODEL: "@cf/baai/bge-m3" })).rejects.toThrow(/does not match EMBEDDING_DIM/);
  });

  it("refuses blank text before any embedding call", async () => {
    const fetchMock = stubEmbeddingsFetch([]);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    env.AI.run = vi.fn();
    await expect(embedMany(["ok", "  "], env, EXTERNAL)).rejects.toThrow(/blank text/);
    await expect(embed("", env, EXTERNAL)).rejects.toThrow(/blank text/);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(vi.mocked(env.AI.run).mock.calls).toHaveLength(0);
  });

  it("brain body105: refuses lone-surrogate embed input before any call, whole astral text passes", async () => {
    const fetchMock = stubEmbeddingsFetch([]);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    env.AI.run = vi.fn();
    await expect(embedMany(["ok", "bad\ud800text"], env, EXTERNAL)).rejects.toThrow(/lone surrogate/);
    await expect(embed("bad\udc00", env, EXTERNAL)).rejects.toThrow(/lone surrogate/);
    await expect(embedMany(["bad\ud800"], env, DEFAULTS)).rejects.toThrow(/lone surrogate/);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(vi.mocked(env.AI.run).mock.calls).toHaveLength(0);
    // A whole astral character is not a lone surrogate: it embeds.
    const okEnv = makeTestEnv();
    okEnv.AI.run = vi.fn().mockResolvedValue({ data: [[1, 0, 0]] });
    await expect(embedMany(["emoji \u{1f600} ok"], okEnv, { ...DEFAULTS, EMBEDDING_DIM: 3 })).resolves.toEqual([[1, 0, 0]]);
  });

  it("refuses invalid dim, blank model and unknown kind before any embedding call", async () => {
    const fetchMock = stubEmbeddingsFetch([]);
    const env = makeTestEnv(undefined, {});
    env.AI.run = vi.fn();
    await expect(embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_DIM: 0 })).rejects.toThrow(/positive integer/);
    await expect(embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_DIM: 1.5 })).rejects.toThrow(/positive integer/);
    await expect(embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_DIM: 4097 })).rejects.toThrow(/positive integer up to 4096/);
    await expect(embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_DIM: 384000 })).rejects.toThrow(/positive integer up to 4096/);
    await expect(embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_MODEL: "  " })).rejects.toThrow(/must not be blank/);
    await expect(embedMany(["a"], env, EXTERNAL, "document" as never)).rejects.toThrow(/kind must be/);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(vi.mocked(env.AI.run).mock.calls).toHaveLength(0);
  });

  it("fails closed on non-finite or zero Workers AI vectors", async () => {
    const env = makeTestEnv(undefined, {});
    env.AI.run = vi.fn().mockResolvedValue({ data: [[Number.NaN, 0]] });
    await expect(embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_MODEL: "@cf/baai/bge-m3" })).rejects.toThrow(/finite non-zero/);
    env.AI.run = vi.fn().mockResolvedValue({ data: [[0, 0]] });
    await expect(embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_MODEL: "@cf/baai/bge-m3" })).rejects.toThrow(/finite non-zero/);
    // Brain body98: finite-non-zero float64 extremes cast to Inf/0 in
    // the float32 index, and a sparse hole copies onward as undefined.
    for (const row of [[1e308, 1e308], [5e-324, 0], [1, ,] as unknown as number[]]) {
      env.AI.run = vi.fn().mockResolvedValue({ data: [row] });
      await expect(embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_MODEL: "@cf/baai/bge-m3" })).rejects.toThrow(/float32-survivable/);
    }
    env.AI.run = vi.fn().mockResolvedValue({ data: [[0.6, 0.8]] });
    await expect(embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_MODEL: "@cf/baai/bge-m3" })).resolves.toEqual([[0.6, 0.8]]);
  });

  it("refuses unknown provider and bad external API base before any embedding call", async () => {
    const fetchMock = stubEmbeddingsFetch([{ index: 0, embedding: [1, 0, 0] }]);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    env.AI.run = vi.fn();
    await expect(embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_PROVIDER: "externa" })).rejects.toThrow(/EMBEDDING_PROVIDER/);
    await expect(embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_API_BASE: "http://gw.example.test/v1" })).rejects.toThrow(/EMBEDDING_API_BASE/);
    await expect(embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_API_BASE: "not a url" })).rejects.toThrow(/EMBEDDING_API_BASE/);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(vi.mocked(env.AI.run).mock.calls).toHaveLength(0);
    const [vector] = await embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_API_BASE: "https://gw.example.test/v1///" });
    expect(vector).toEqual([1, 0]);
    expect(fetchMock.mock.calls[0][0]).toBe("https://gw.example.test/v1/embeddings");
    // Brain body26: same padded-base trim on the embeddings face.
    await embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_API_BASE: "  https://gw.example.test/v1/  " });
    expect(fetchMock.mock.calls[1][0]).toBe("https://gw.example.test/v1/embeddings");
  });

  it("refuses a bare string or empty texts before any embedding call (body23)", async () => {
    const fetchMock = stubEmbeddingsFetch([{ index: 0, embedding: [1, 0, 0] }]);
    const env = makeTestEnv(undefined, {});
    env.AI.run = vi.fn();
    await expect(embedMany("abc" as never, env, EXTERNAL)).rejects.toThrow(/non-empty array/);
    await expect(embedMany([], env, EXTERNAL)).rejects.toThrow(/non-empty array/);
    await expect(embedMany(null as never, env, EXTERNAL)).rejects.toThrow(/non-empty array/);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(vi.mocked(env.AI.run).mock.calls).toHaveLength(0);
  });

  it("brain body24: a whitespace-only EMBEDDING_API_KEY throws before any fetch, padded keys trim", async () => {
    const fetchMock = stubEmbeddingsFetch([{ index: 0, embedding: [1, 0, 0] }]);
    const blank = makeTestEnv(undefined, { EMBEDDING_API_KEY: "  \n" });
    await expect(embedMany(["a"], blank, EXTERNAL)).rejects.toThrow(/EMBEDDING_API_KEY/);
    expect(fetchMock).not.toHaveBeenCalled();
    const padded = makeTestEnv(undefined, { EMBEDDING_API_KEY: " test-key " });
    await embedMany(["a"], padded, EXTERNAL);
    expect(fetchMock.mock.calls[0][1].headers).toEqual(expect.objectContaining({ Authorization: "Bearer test-key" }));
  });
  it("brain body25: a padded EMBEDDING_MODEL trims before routing and sending", async () => {
    const fetchMock = stubEmbeddingsFetch([{ index: 0, embedding: [1, 0, 0] }]);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    await embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_MODEL: "  nvidia/nemotron-3.5-embed-8b\n" });
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body)).model).toBe("nvidia/nemotron-3.5-embed-8b");
    // A padded @cf/ model stays on Workers AI under an external provider.
    const held = makeTestEnv();
    held.AI.run = vi.fn().mockResolvedValue({ data: [[1, 0]] }) as any;
    const vectors = await embedMany(["a"], held, { ...EXTERNAL, EMBEDDING_MODEL: " @cf/baai/bge-m3 " });
    expect(vectors).toEqual([[1, 0]]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const run = vi.mocked(held.AI.run);
    expect(run.mock.calls[0][0]).toBe("@cf/baai/bge-m3");
    expect(run.mock.calls[0][1]).toEqual({ text: ["a"], truncate_inputs: true });
  });
  it("brain body29: internal-whitespace model or key rejects before any embedding call", async () => {
    const fetchMock = stubEmbeddingsFetch([{ index: 0, embedding: [1, 0, 0] }]);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "good-key" });
    env.AI.run = vi.fn();
    await expect(embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_MODEL: "nvidia/ nemotron" })).rejects.toThrow(/whitespace/);
    const badKey = makeTestEnv(undefined, { EMBEDDING_API_KEY: "bad\nkey" });
    badKey.AI.run = vi.fn();
    await expect(embedMany(["a"], badKey, EXTERNAL)).rejects.toThrow(/EMBEDDING_API_KEY/);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(vi.mocked(env.AI.run).mock.calls).toHaveLength(0);
  });
  it("brain body28: refuses oversized text count or total size before any embedding call", async () => {
    const fetchMock = stubEmbeddingsFetch([{ index: 0, embedding: [1, 0, 0] }]);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "k" });
    env.AI.run = vi.fn();
    await expect(embedMany(Array.from({ length: 1025 }, () => "a"), env, EXTERNAL)).rejects.toThrow(/at most 1024/);
    await expect(embedMany(["x".repeat(2 * 1024 * 1024 + 1)], env, EXTERNAL)).rejects.toThrow(/at most 1024/);
    await expect(embed("x".repeat(2 * 1024 * 1024 + 1), env, EXTERNAL)).rejects.toThrow(/at most 1024/);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(vi.mocked(env.AI.run).mock.calls).toHaveLength(0);
  });
  it("brain body30: texts snapshot once, getter second-reads and sparse holes never reach upstream", async () => {
    const fetchMock = stubEmbeddingsFetch([{ index: 0, embedding: [1, 0] }]);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    let reads = 0;
    const evil: string[] = [];
    Object.defineProperty(evil, "0", { enumerable: true, get: () => (++reads <= 1 ? "a" : "x".repeat(3 * 1024 * 1024)) });
    evil.length = 1;
    await embedMany(evil, env, EXTERNAL);
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body)).input).toEqual(["a"]);
    const sparse: string[] = [];
    sparse.length = 1;
    await expect(embedMany(sparse, env, EXTERNAL)).rejects.toThrow(/blank text/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("brain body31: scalar config snapshot once, getter second-reads never reach upstream", async () => {
    const fetchMock = stubEmbeddingsFetch([{ index: 0, embedding: [3, 4, 99] }]);
    const env = makeTestEnv(); (env as any).EMBEDDING_API_KEY = "test-key";
    // EMBEDDING_DIM validates at 2; the 0 second read must not truncate
    // the vector to empty.
    let dimReads = 0;
    const evilDim: any = { ...EXTERNAL };
    Object.defineProperty(evilDim, "EMBEDDING_DIM", { enumerable: true, get: () => (++dimReads <= 1 ? 2 : 0) });
    const [vector] = await embedMany(["a"], env, evilDim);
    expect(vector).toHaveLength(2);
    expect(vector[0]).toBeCloseTo(0.6);
    expect(vector[1]).toBeCloseTo(0.8);
    // EMBEDDING_MODEL validates non-blank; the blank second read must
    // not route under "".
    let modelReads = 0;
    const evilModel: any = { ...EXTERNAL };
    Object.defineProperty(evilModel, "EMBEDDING_MODEL", { enumerable: true, get: () => (++modelReads <= 1 ? EXTERNAL.EMBEDDING_MODEL : "") });
    await embedMany(["a"], env, evilModel);
    expect(JSON.parse(String(fetchMock.mock.calls[1][1].body)).model).toBe(EXTERNAL.EMBEDDING_MODEL);
  });
  it("brain body32: control characters in model/base/key reject before any call", async () => {
    const fetchMock = stubEmbeddingsFetch([{ index: 0, embedding: [3, 4, 99] }]);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "good-key" });
    await expect(embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_MODEL: "nvidia/\u0001embed" })).rejects.toThrow(/control/);
    await expect(embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_API_BASE: "https://gw.example.test/v\u007f1" })).rejects.toThrow(/valid https/);
    const badKey = makeTestEnv(undefined, { EMBEDDING_API_KEY: "bad\u0001key" });
    await expect(embedMany(["a"], badKey, EXTERNAL)).rejects.toThrow(/secret is not set/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("brain body33: dot-segment/backslash/space base rejects before any embedding call", async () => {
    const fetchMock = stubEmbeddingsFetch([{ index: 0, embedding: [3, 4, 99] }]);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    for (const base of [
      "https://gw.example.test/v1/../admin",
      "https://gw.example.test/v1/%2e%2e/admin",
      "https://gw.example.test/v1\\..\\admin",
      "https://gw.example.test/v 1",
    ]) {
      await expect(embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_API_BASE: base })).rejects.toThrow(/valid https/);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("brain body34: non-ASCII in model/base/key rejects before any embedding call", async () => {
    const fetchMock = stubEmbeddingsFetch([{ index: 0, embedding: [3, 4, 99] }]);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "good-key" });
    await expect(embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_MODEL: "nvidia/embed\u00e9" })).rejects.toThrow(/non-ASCII/);
    await expect(embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_API_BASE: "https://gw.example.test/v\uff11" })).rejects.toThrow(/valid https/);
    const badKey = makeTestEnv(undefined, { EMBEDDING_API_KEY: "bad\u201ckey" });
    await expect(embedMany(["a"], badKey, EXTERNAL)).rejects.toThrow(/secret is not set/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("brain body35: oversized model/base/key rejects before any embedding call", async () => {
    const fetchMock = stubEmbeddingsFetch([{ index: 0, embedding: [3, 4, 99] }]);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    await expect(embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_MODEL: "nvidia/" + "a".repeat(300) })).rejects.toThrow(/too long/);
    await expect(embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_API_BASE: "https://gw.example.test/" + "a".repeat(2100) })).rejects.toThrow(/valid https/);
    const badKey = makeTestEnv(undefined, { EMBEDDING_API_KEY: "k".repeat(5000) });
    await expect(embedMany(["a"], badKey, EXTERNAL)).rejects.toThrow(/secret is not set/);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("brain body36: private/local/metadata base host rejects before any embedding call", async () => {
    const fetchMock = stubEmbeddingsFetch([{ index: 0, embedding: [3, 4, 99] }]);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "embed-key" });
    for (const base of [
      "https://localhost/v1",
      "https://metadata.google.internal./v1",
      "https://127.1/v1",
      "https://100.64.0.8/v1",
      "https://198.18.0.8/v1",
      "https://[::ffff:a9fe:a9fe]/v1",
    ]) {
      await expect(embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_API_BASE: base })).rejects.toThrow(/valid https/);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("brain body37: external embeddings fetch refuses redirects out of the configured route", async () => {
    const fetchMock = stubEmbeddingsFetch([{ index: 0, embedding: [3, 4, 99] }]);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "k" });
    await embedMany(["a"], env, EXTERNAL);
    expect(fetchMock.mock.calls[0][1].redirect).toBe("manual");
  });
  it("brain body38: nonstandard base port rejects before any embedding call", async () => {
    const fetchMock = stubEmbeddingsFetch([{ index: 0, embedding: [3, 4, 99] }]);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "k" });
    for (const base of ["https://gw.example.test:8443/v1", "https://gw.example.test:2375/v1"]) {
      await expect(embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_API_BASE: base })).rejects.toThrow(/valid https/);
    }
    expect(fetchMock).not.toHaveBeenCalled();
    await embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_API_BASE: "https://gw.example.test:443/v1" });
  });
  it("brain body39: percent-encoded base path rejects before any embedding call", async () => {
    const fetchMock = stubEmbeddingsFetch([{ index: 0, embedding: [3, 4, 99] }]);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "k" });
    for (const base of ["https://gw.example.test/%76%31", "https://gw.example.test/v1%23admin", "https://gw.example.test/v1%40x"]) {
      await expect(embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_API_BASE: base })).rejects.toThrow(/valid https/);
    }
    expect(fetchMock).not.toHaveBeenCalled();
    await embedMany(["a"], env, EXTERNAL);
  });
  it("brain body40: empty-segment base path rejects before any embedding call", async () => {
    const fetchMock = stubEmbeddingsFetch([{ index: 0, embedding: [3, 4, 99] }]);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "k" });
    for (const base of ["https://gw.example.test//v1", "https://gw.example.test/v1//admin"]) {
      await expect(embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_API_BASE: base })).rejects.toThrow(/valid https/);
    }
    expect(fetchMock).not.toHaveBeenCalled();
    await embedMany(["a"], env, EXTERNAL);
  });
  it("brain body41: separator base path segment rejects before any embedding call", async () => {
    const fetchMock = stubEmbeddingsFetch([{ index: 0, embedding: [3, 4, 99] }]);
const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "k" });
    for (const base of ["https://gw.example.test/v1;admin", "https://gw.example.test/v1=admin", "https://gw.example.test/v1&admin"]) {
      await expect(embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_API_BASE: base })).rejects.toThrow(/valid https/);
    }
    expect(fetchMock).not.toHaveBeenCalled();
    await embedMany(["a"], env, EXTERNAL);
  });
  it("brain body42: separator embedding model rejects before any call", async () => {
    const fetchMock = stubEmbeddingsFetch([{ index: 0, embedding: [3, 4, 99] }]);
const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    for (const EMBEDDING_MODEL of ["nvidia/model?admin", "nvidia//model", "nvidia/../model"]) {
      await expect(embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_MODEL })).rejects.toThrow(/EMBEDDING_MODEL/);
    }
    expect(fetchMock).not.toHaveBeenCalled();
    await embedMany(["a"], env, EXTERNAL);
  });
  it("brain body43: separator embedding key rejects before any call", async () => {
    const fetchMock = stubEmbeddingsFetch([{ index: 0, embedding: [3, 4, 99] }]);
    for (const bad of ['bad"key', "bad;key", "bad#key"]) {
      const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: bad });
      await expect(embedMany(["a"], env, EXTERNAL)).rejects.toThrow(/EMBEDDING_API_KEY/);
    }
    expect(fetchMock).not.toHaveBeenCalled();
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "good-key_1.2~+/=" });
    await embedMany(["a"], env, EXTERNAL);
  });
  it("brain body44: empty-delimiter embedding base rejects before any call", async () => {
    const fetchMock = stubEmbeddingsFetch([{ index: 0, embedding: [3, 4, 99] }]);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "k" });
    for (const base of ["https://gw.example.test/v1?", "https://gw.example.test/v1#", "https://@gw.example.test/v1"]) {
      await expect(embedMany(["a"], env, { ...EXTERNAL, EMBEDDING_API_BASE: base })).rejects.toThrow(/valid https/);
    }
    expect(fetchMock).not.toHaveBeenCalled();
    await embedMany(["a"], env, EXTERNAL);
  });
  it("brain body45: duplicate JSON keys in the external embeddings response fail closed", async () => {
    const raw = '{"data":[{"index":0,"embedding":[0,1,0]}],"data":[{"index":0,"embedding":[1,0,0]}]}';
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => new Response(raw, { status: 200, headers: { "Content-Type": "application/json" } })));
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    await expect(embedMany(["a"], env, EXTERNAL)).rejects.toThrow(/duplicate keys/);
    stubEmbeddingsFetch([{ index: 0, embedding: [3, 4, 99] }]);
    await embedMany(["a"], env, EXTERNAL);
  });
  it("brain body46: object-identity claims in the external embeddings response fail closed", async () => {
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    for (const payload of [
      { object: "chat.completion", data: [{ index: 0, embedding: [3, 4, 99] }] },
      { object: "list", data: [{ object: "chat.completion", index: 0, embedding: [3, 4, 99] }] },
    ]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(embedMany(["a"], env, EXTERNAL)).rejects.toThrow(/object/);
    }
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      object: "list", data: [{ object: "embedding", index: 0, embedding: [3, 4, 99] }],
    }), { status: 200, headers: { "Content-Type": "application/json" } })));
    await embedMany(["a"], env, EXTERNAL);
  });
  it("brain body57: error channel beside external embedding vectors fails closed", async () => {
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    for (const payload of [
      { error: { message: "partial failure" }, data: [{ index: 0, embedding: [3, 4, 99] }] },
      { error: "upstream degraded", data: [{ index: 0, embedding: [3, 4, 99] }] },
      { data: [{ index: 0, embedding: [3, 4, 99], error: { message: "row failed" } }] },
    ]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(embedMany(["a"], env, EXTERNAL)).rejects.toThrow(/error/);
    }
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      error: null, data: [{ index: 0, embedding: [3, 4, 99], error: "" }],
    }), { status: 200, headers: { "Content-Type": "application/json" } })));
    await embedMany(["a"], env, EXTERNAL);
  });
  it("brain body57: error channel beside Workers AI embedding vectors fails closed", async () => {
    const cfg = { ...DEFAULTS, EMBEDDING_DIM: 2 };
    for (const result of [
      { error: { message: "partial failure" }, data: [[3, 4]] },
      { error: "upstream degraded", data: [[3, 4]] },
    ]) {
      const env = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue(result) } as unknown as Ai });
      await expect(embedMany(["a"], env, cfg)).rejects.toThrow(/error/);
    }
    const env = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue({ error: null, data: [[3, 4]] }) } as unknown as Ai });
    await expect(embedMany(["a"], env, cfg)).resolves.toEqual([[3, 4]]);
  });
  it("brain body58: extra-channel fields beside external embedding vectors fail closed", async () => {
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    for (const payload of [
      { thinking: "poison", data: [{ index: 0, embedding: [3, 4, 99] }] },
      { citations: [{ url: "https://example.test" }], data: [{ index: 0, embedding: [3, 4, 99] }] },
      { message: { content: "poison" }, data: [{ index: 0, embedding: [3, 4, 99] }] },
      { data: [{ index: 0, embedding: [3, 4, 99], thinking: "poison" }] },
      { data: [{ index: 0, embedding: [3, 4, 99], output_text: "poison" }] },
    ]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(embedMany(["a"], env, EXTERNAL)).rejects.toThrow(/extra|channel/);
    }
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      object: "list", model: EXTERNAL.EMBEDDING_MODEL, usage: { prompt_tokens: 1 }, thinking: null, citations: [],
      data: [{ object: "embedding", index: 0, embedding: [3, 4, 99], thinking: "" }],
    }), { status: 200, headers: { "Content-Type": "application/json" } })));
    await embedMany(["a"], env, EXTERNAL);
  });
  it("brain body58: extra-channel fields beside Workers AI embedding vectors fail closed", async () => {
    const cfg = { ...DEFAULTS, EMBEDDING_DIM: 2 };
    for (const result of [
      { thinking: "poison", data: [[3, 4]] },
      { citations: [{ url: "https://example.test" }], data: [[3, 4]] },
      { response: "poison", data: [[3, 4]] },
    ]) {
      const env = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue(result) } as unknown as Ai });
      await expect(embedMany(["a"], env, cfg)).rejects.toThrow(/extra|channel/);
    }
    const env = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue({ shape: [1, 2], thinking: null, data: [[3, 4]] }) } as unknown as Ai });
    await expect(embedMany(["a"], env, cfg)).resolves.toEqual([[3, 4]]);
  });
  it("brain body59: Workers AI shape claim contradicting the vectors fails closed", async () => {
    const cfg = { ...DEFAULTS, EMBEDDING_DIM: 2 };
    for (const result of [
      { shape: [2, 2], data: [[3, 4]] },
      { shape: [1, 3], data: [[3, 4]] },
      { shape: [1], data: [[3, 4]] },
      { shape: "1x2", data: [[3, 4]] },
      { shape: [1.5, 2], data: [[3, 4]] },
    ]) {
      const env = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue(result) } as unknown as Ai });
      await expect(embedMany(["a"], env, cfg)).rejects.toThrow(/shape/);
    }
    for (const result of [
      { shape: [1, 2], data: [[3, 4]] },
      { shape: null, data: [[3, 4]] },
      { data: [[3, 4]] },
    ]) {
      const env = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue(result) } as unknown as Ai });
      await expect(embedMany(["a"], env, cfg)).resolves.toEqual([[3, 4]]);
    }
  });
  it("brain body60: external rows of mixed raw dimension fail closed", async () => {
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "k" });
    // Mixed raw lengths inside one batch: truncation hid the mismatch.
    stubEmbeddingsFetch([
      { index: 0, embedding: [3, 4, 99] },
      { index: 1, embedding: [3, 4] },
    ]);
    await expect(embedMany(["a", "b"], env, EXTERNAL)).rejects.toThrow(/inconsistent.*dimension/);
    // Raw dimension changing between batches (26 texts = two batches).
    let call = 0;
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? "{}"));
      const len = ++call === 1 ? 3 : 4;
      const data = (body.input as string[]).map((_, index) => ({ index, embedding: Array.from({ length: len }, (_, i) => i + 1) }));
      return new Response(JSON.stringify({ data }), { status: 200, headers: { "Content-Type": "application/json" } });
    }));
    await expect(embedMany(Array.from({ length: 26 }, (_, i) => `t${i}`), env, EXTERNAL)).rejects.toThrow(/inconsistent.*dimension/);
    // Uniform raw dimension across rows and batches passes.
    stubEmbeddingsFetch((input) => input.map((_, index) => ({ index, embedding: [3, 4, 99] })));
    await expect(embedMany(Array.from({ length: 26 }, (_, i) => `t${i}`), env, EXTERNAL)).resolves.toHaveLength(26);
  });
  it("brain body61: embedding model claim contradicting the requested model fails closed", async () => {
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "k" });
    for (const model of ["nvidia/other-embed", "", 42, { name: "x" }]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        object: "list", model, data: [{ index: 0, embedding: [3, 4, 99] }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(embedMany(["a"], env, EXTERNAL)).rejects.toThrow(/model/);
    }
    for (const model of [EXTERNAL.EMBEDDING_MODEL, null, undefined]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        object: "list", model, data: [{ index: 0, embedding: [3, 4, 99] }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(embedMany(["a"], env, EXTERNAL)).resolves.toHaveLength(1);
    }
    const cfg = { ...DEFAULTS, EMBEDDING_DIM: 2 };
    for (const result of [
      { model: "@cf/baai/other", data: [[3, 4]] },
      { model: "", data: [[3, 4]] },
      { model: 42, data: [[3, 4]] },
    ]) {
      const wenv = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue(result) } as unknown as Ai });
      await expect(embedMany(["a"], wenv, cfg)).rejects.toThrow(/model/);
    }
    for (const result of [
      { model: cfg.EMBEDDING_MODEL, data: [[3, 4]] },
      { model: null, data: [[3, 4]] },
      { data: [[3, 4]] },
    ]) {
      const wenv = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue(result) } as unknown as Ai });
      await expect(embedMany(["a"], wenv, cfg)).resolves.toEqual([[3, 4]]);
    }
  });

  it("brain body63: usage claim contradicting itself fails closed on both embedding faces", async () => {
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "k" });
    for (const usage of ["lots", { prompt_tokens: -1 }, { total_tokens: 1.5 }, { prompt_tokens: 1, completion_tokens: 1, total_tokens: 99 }]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        object: "list", usage, data: [{ index: 0, embedding: [3, 4, 99] }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(embedMany(["a"], env, EXTERNAL)).rejects.toThrow(/usage/);
    }
    for (const usage of [{ prompt_tokens: 1, total_tokens: 1 }, null, undefined]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        object: "list", usage, data: [{ index: 0, embedding: [3, 4, 99] }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(embedMany(["a"], env, EXTERNAL)).resolves.toHaveLength(1);
    }
    const cfg = { ...DEFAULTS, EMBEDDING_DIM: 2 };
    for (const result of [
      { usage: { prompt_tokens: -1 }, data: [[3, 4]] },
      { usage: "lots", data: [[3, 4]] },
    ]) {
      const wenv = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue(result) } as unknown as Ai });
      await expect(embedMany(["a"], wenv, cfg)).rejects.toThrow(/usage/);
    }
    const wenv = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue({ usage: { prompt_tokens: 1 }, data: [[3, 4]] }) } as unknown as Ai });
    await expect(embedMany(["a"], wenv, cfg)).resolves.toEqual([[3, 4]]);
  });

  it("brain body64: identity claim contradicting itself fails closed on both embedding faces", async () => {
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "k" });
    for (const claim of [{ id: 42 }, { id: "" }, { created: -1 }, { created: "now" }]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        object: "list", ...claim, data: [{ index: 0, embedding: [3, 4, 99] }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(embedMany(["a"], env, EXTERNAL)).rejects.toThrow(/identity/);
    }
    for (const claim of [{ id: "emb-1", created: 1700000000 }, { id: null, created: null }, {}]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        object: "list", ...claim, data: [{ index: 0, embedding: [3, 4, 99] }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(embedMany(["a"], env, EXTERNAL)).resolves.toHaveLength(1);
    }
    const cfg = { ...DEFAULTS, EMBEDDING_DIM: 2 };
    for (const result of [
      { id: 42, data: [[3, 4]] },
      { created: 1.5, data: [[3, 4]] },
    ]) {
      const wenv = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue(result) } as unknown as Ai });
      await expect(embedMany(["a"], wenv, cfg)).rejects.toThrow(/identity/);
    }
    const wenv = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue({ id: "x", created: 1700000000, data: [[3, 4]] }) } as unknown as Ai });
    await expect(embedMany(["a"], wenv, cfg)).resolves.toEqual([[3, 4]]);
  });

  it("brain body76: blank identity claim fails closed on both embedding faces", async () => {
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "k" });
    for (const claim of [{ id: " " }, { system_fingerprint: "" }, { system_fingerprint: "fp 1" }]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        object: "list", ...claim, data: [{ index: 0, embedding: [3, 4, 99] }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(embedMany(["a"], env, EXTERNAL)).rejects.toThrow(/identity/);
    }
    const cfg = { ...DEFAULTS, EMBEDDING_DIM: 2 };
    const wenv = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue({ system_fingerprint: " ", data: [[3, 4]] }) } as unknown as Ai });
    await expect(embedMany(["a"], wenv, cfg)).rejects.toThrow(/identity/);
    const ok = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue({ id: "x", system_fingerprint: "fp_1", data: [[3, 4]] }) } as unknown as Ai });
    await expect(embedMany(["a"], ok, cfg)).resolves.toEqual([[3, 4]]);
  });

  it("brain body77: future created claim fails closed on both embedding faces", async () => {
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "k" });
    const future = Math.floor(Date.now() / 1000) + 7 * 86400;
    for (const created of [future, 1798376252000]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        object: "list", created, data: [{ index: 0, embedding: [3, 4, 99] }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(embedMany(["a"], env, EXTERNAL)).rejects.toThrow(/identity/);
    }
    const cfg = { ...DEFAULTS, EMBEDDING_DIM: 2 };
    const wenv = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue({ created: future, data: [[3, 4]] }) } as unknown as Ai });
    await expect(embedMany(["a"], wenv, cfg)).rejects.toThrow(/identity/);
    const ok = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue({ created: Math.floor(Date.now() / 1000), data: [[3, 4]] }) } as unknown as Ai });
    await expect(embedMany(["a"], ok, cfg)).resolves.toEqual([[3, 4]]);
  });

  it("brain body78: non-ASCII identity claim fails closed on both embedding faces", async () => {
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "k" });
    for (const bad of [{ id: "emb-\u200b123" }, { system_fingerprint: "fp_\u202e123" }]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        object: "list", ...bad, data: [{ index: 0, embedding: [3, 4, 99] }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(embedMany(["a"], env, EXTERNAL)).rejects.toThrow(/identity/);
    }
    const cfg = { ...DEFAULTS, EMBEDDING_DIM: 2 };
    const wenv = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue({ id: "\uff45mb-123", data: [[3, 4]] }) } as unknown as Ai });
    await expect(embedMany(["a"], wenv, cfg)).rejects.toThrow(/identity/);
    const ok = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue({ id: "emb-123", system_fingerprint: "fp_123", data: [[3, 4]] }) } as unknown as Ai });
    await expect(embedMany(["a"], ok, cfg)).resolves.toEqual([[3, 4]]);
  });

  it("brain body79: oversized identity claim fails closed on both embedding faces", async () => {
const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    for (const bad of [{ id: "emb-" + "x".repeat(300) }, { system_fingerprint: "fp_" + "x".repeat(300) }]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        object: "list", ...bad, data: [{ index: 0, embedding: [3, 4, 99] }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(embedMany(["a"], env, EXTERNAL)).rejects.toThrow(/identity/);
    }
    const cfg = { ...DEFAULTS, EMBEDDING_DIM: 2 };
    const wenv = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue({ id: "emb-" + "x".repeat(300), data: [[3, 4]] }) } as unknown as Ai });
    await expect(embedMany(["a"], wenv, cfg)).rejects.toThrow(/identity/);
    const ok = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue({ id: "emb-" + "x".repeat(100), system_fingerprint: "fp_123", data: [[3, 4]] }) } as unknown as Ai });
    await expect(embedMany(["a"], ok, cfg)).resolves.toEqual([[3, 4]]);
  });

  it("brain body80: ancient created identity claim fails closed on both embedding faces", async () => {
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "k" });
    for (const created of [0, 946684800]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        object: "list", created, data: [{ index: 0, embedding: [3, 4, 99] }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(embedMany(["a"], env, EXTERNAL)).rejects.toThrow(/identity/);
    }
    const cfg = { ...DEFAULTS, EMBEDDING_DIM: 2 };
    const wenv = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue({ created: 0, data: [[3, 4]] }) } as unknown as Ai });
    await expect(embedMany(["a"], wenv, cfg)).rejects.toThrow(/identity/);
    const ok = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue({ created: Math.floor(Date.now() / 1000), data: [[3, 4]] }) } as unknown as Ai });
    await expect(embedMany(["a"], ok, cfg)).resolves.toEqual([[3, 4]]);
  });

  it("brain body81: punctuation identity claim fails closed on both embedding faces", async () => {
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "k" });
    for (const claim of [{ id: "emb/123" }, { id: "emb#1" }, { system_fingerprint: "fp@1" }]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        object: "list", ...claim, data: [{ index: 0, embedding: [3, 4, 99] }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(embedMany(["a"], env, EXTERNAL)).rejects.toThrow(/identity/);
    }
    const cfg = { ...DEFAULTS, EMBEDDING_DIM: 2 };
    const wenv = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue({ id: "emb/1", data: [[3, 4]] }) } as unknown as Ai });
    await expect(embedMany(["a"], wenv, cfg)).rejects.toThrow(/identity/);
    const ok = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue({ id: "emb-123_abc.def:1", system_fingerprint: "fp_123", data: [[3, 4]] }) } as unknown as Ai });
    await expect(embedMany(["a"], ok, cfg)).resolves.toEqual([[3, 4]]);
  });

  it("brain body82: punctuation-only identity claim fails closed on both embedding faces", async () => {
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "k" });
    for (const claim of [{ id: "..." }, { id: "---" }, { system_fingerprint: "___" }]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        object: "list", ...claim, data: [{ index: 0, embedding: [3, 4, 99] }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(embedMany(["a"], env, EXTERNAL)).rejects.toThrow(/identity/);
    }
    const cfg = { ...DEFAULTS, EMBEDDING_DIM: 2 };
    const wenv = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue({ id: "...", data: [[3, 4]] }) } as unknown as Ai });
    await expect(embedMany(["a"], wenv, cfg)).rejects.toThrow(/identity/);
    const ok = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue({ id: "emb-123", system_fingerprint: "fp_123", data: [[3, 4]] }) } as unknown as Ai });
    await expect(embedMany(["a"], ok, cfg)).resolves.toEqual([[3, 4]]);
  });

  it("brain body65: usage detail sub-claims contradicting themselves fail closed on both embedding faces", async () => {
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "k" });
    for (const usage of [
      { prompt_tokens: 5, prompt_tokens_details: { cached_tokens: -1 } },
      { prompt_tokens: 5, prompt_tokens_details: { cached_tokens: 99 } },
      { prompt_tokens: 5, prompt_tokens_details: "lots" },
      { input_tokens: 5, input_tokens_details: { cached_tokens: "3" } },
    ]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        object: "list", usage, data: [{ index: 0, embedding: [3, 4, 99] }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(embedMany(["a"], env, EXTERNAL)).rejects.toThrow(/usage/);
    }
    for (const usage of [
      { prompt_tokens: 5, total_tokens: 5, prompt_tokens_details: { cached_tokens: 3 } },
      { prompt_tokens_details: null },
    ]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        object: "list", usage, data: [{ index: 0, embedding: [3, 4, 99] }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(embedMany(["a"], env, EXTERNAL)).resolves.toHaveLength(1);
    }
    const cfg = { ...DEFAULTS, EMBEDDING_DIM: 2 };
    for (const result of [
      { usage: { prompt_tokens: 5, prompt_tokens_details: { cached_tokens: 99 } }, data: [[3, 4]] },
      { usage: { completion_tokens: 5, completion_tokens_details: { reasoning_tokens: -1 } }, data: [[3, 4]] },
    ]) {
      const wenv = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue(result) } as unknown as Ai });
      await expect(embedMany(["a"], wenv, cfg)).rejects.toThrow(/usage/);
    }
    const wenv = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue({ usage: { prompt_tokens: 5, prompt_tokens_details: { cached_tokens: 3 } }, data: [[3, 4]] }) } as unknown as Ai });
    await expect(embedMany(["a"], wenv, cfg)).resolves.toEqual([[3, 4]]);
  });

  it("brain body70: extra usage fields beside clean vectors fail closed on both embedding faces", async () => {
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "k" });
    for (const usage of [
      { prompt_tokens: 1, thinking: "poison" },
      { prompt_tokens: 1, citations: ["https://example.invalid"] },
      { total_tokens: 1, shadow_answer: { text: "poison" } },
    ]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        object: "list", usage, data: [{ index: 0, embedding: [3, 4, 99] }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(embedMany(["a"], env, EXTERNAL)).rejects.toThrow(/usage/);
    }
    for (const usage of [
      { prompt_tokens: 1, total_tokens: 1, thinking: null, citations: [] },
      { prompt_tokens: 5, prompt_tokens_details: { cached_tokens: 3 } },
    ]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        object: "list", usage, data: [{ index: 0, embedding: [3, 4, 99] }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(embedMany(["a"], env, EXTERNAL)).resolves.toHaveLength(1);
    }
    const cfg = { ...DEFAULTS, EMBEDDING_DIM: 2 };
    for (const result of [
      { usage: { prompt_tokens: 1, thinking: "poison" }, data: [[3, 4]] },
      { usage: { total_tokens: 1, cost: 42 }, data: [[3, 4]] },
    ]) {
      const wenv = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue(result) } as unknown as Ai });
      await expect(embedMany(["a"], wenv, cfg)).rejects.toThrow(/usage/);
    }
    const wenv = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue({ usage: { prompt_tokens: 1, thinking: null }, data: [[3, 4]] }) } as unknown as Ai });
    await expect(embedMany(["a"], wenv, cfg)).resolves.toEqual([[3, 4]]);
  });
  it("brain body73: object-identity claim beside Workers AI embedding vectors fails closed", async () => {
    const cfg = { ...DEFAULTS, EMBEDDING_DIM: 2 };
    for (const result of [
      { object: "chat.completion", data: [[3, 4]] },
      { object: "embedding", data: [[3, 4]] },
      { object: 42, data: [[3, 4]] },
    ]) {
      const env = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue(result) } as unknown as Ai });
      await expect(embedMany(["a"], env, cfg)).rejects.toThrow(/object/);
    }
    for (const result of [
      { object: "list", data: [[3, 4]] },
      { object: null, shape: [1, 2], data: [[3, 4]] },
      { data: [[3, 4]] },
    ]) {
      const env = makeTestEnv(undefined, { AI: { run: vi.fn().mockResolvedValue(result) } as unknown as Ai });
      await expect(embedMany(["a"], env, cfg)).resolves.toEqual([[3, 4]]);
    }
  });

  it("brain body75: spliced embedding batches with changing identity fail closed", async () => {
    const texts = Array.from({ length: 26 }, (_, i) => `t${i}`);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    for (const second of [
      { id: "emb-2", created: 1700000100, system_fingerprint: "fp-1" },
      { id: "emb-1", created: 1700000200, system_fingerprint: "fp-1" },
      { id: "emb-1", created: 1700000100, system_fingerprint: "fp-2" },
    ]) {
      let call = 0;
      vi.stubGlobal("fetch", vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
        const input = JSON.parse(String(init?.body ?? "{}")).input as string[];
        const identity = call++ === 0 ? { id: "emb-1", created: 1700000100, system_fingerprint: "fp-1" } : second;
        return new Response(JSON.stringify({
          object: "list", ...identity,
          data: input.map((_, i) => ({ index: i, embedding: [3, 4, 99] })),
        }), { status: 200, headers: { "Content-Type": "application/json" } });
      }));
      await expect(embedMany(texts, env, EXTERNAL)).rejects.toThrow(/identity/);
    }
    // Same identity across batches, and absent identity, pass.
    let call = 0;
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
      const input = JSON.parse(String(init?.body ?? "{}")).input as string[];
      const identity = call++ === 0 ? { id: "emb-1", created: 1700000100, system_fingerprint: "fp-1" } : { id: "emb-1", created: 1700000100 };
      return new Response(JSON.stringify({
        object: "list", ...identity,
        data: input.map((_, i) => ({ index: i, embedding: [3, 4, 99] })),
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    }));
    await expect(embedMany(texts, env, EXTERNAL)).resolves.toHaveLength(26);
    // Workers face mirrors it.
    const cfg = { ...DEFAULTS, EMBEDDING_DIM: 2, EMBEDDING_MODEL: "@cf/baai/bge-m3" };
    let wcall = 0;
    const wenv = makeTestEnv(undefined, { AI: { run: vi.fn().mockImplementation(async (_m: string, input: any) => ({
      id: wcall++ === 0 ? "emb-1" : "emb-2",
      data: (input.text as string[]).map(() => [3, 4]),
    })) } as unknown as Ai });
    await expect(embedMany(texts, wenv, cfg)).rejects.toThrow(/identity/);
  });

  it("body83: retries a transient 503 then succeeds", async () => {
    let call = 0;
    const fn = vi.fn().mockImplementation(async () => {
      call++;
      if (call < 3) return new Response("busy", { status: 503 });
      return new Response(JSON.stringify({ data: [{ index: 0, embedding: [3, 4, 99] }] }), { status: 200, headers: { "Content-Type": "application/json" } });
    });
    vi.stubGlobal("fetch", fn);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    const [vector] = await embedMany(["a"], env, EXTERNAL);
    expect(vector[0]).toBeCloseTo(0.6);
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("body83: a definitive 401 is never retried", async () => {
    const fn = vi.fn().mockImplementation(async () => new Response("no", { status: 401 }));
    vi.stubGlobal("fetch", fn);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    await expect(embedMany(["a"], env, EXTERNAL)).rejects.toThrow(/HTTP 401/);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it("body83: transient failures exhausting retries still fail closed", async () => {
    const fn = vi.fn().mockImplementation(async () => { throw new TypeError("fetch failed"); });
    vi.stubGlobal("fetch", fn);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    await expect(embedMany(["a"], env, EXTERNAL)).rejects.toThrow(/fetch failed/);
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it("body89: duplicate texts are embedded once and mapped back in order", async () => {
    const fn = stubEmbeddingsFetch((input: string[]) =>
      input.map((t, index) => ({ index, embedding: t === "a" ? [7, 0, 0] : [0, 7, 0] })));
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    const vectors = await embedMany(["a", "b", "a", "a", "b"], env, EXTERNAL);
    expect(vectors).toEqual([[1, 0], [0, 1], [1, 0], [1, 0], [0, 1]]);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(fn.mock.calls[0][1]?.body)).input).toEqual(["a", "b"]);
    vectors[0][0] = 99;
    expect(vectors[2][0]).toBe(1);
  });

  it("body89: duplicate texts on the Workers face are embedded once", async () => {
    const cfg = { ...DEFAULTS, EMBEDDING_DIM: 2, EMBEDDING_MODEL: "@cf/baai/bge-m3" };
    const run = vi.fn().mockImplementation(async (_m: string, input: any) => ({
      data: (input.text as string[]).map((t: string) => (t === "a" ? [1, 0] : [0, 1])),
    }));
    const env = makeTestEnv(undefined, { AI: { run } as unknown as Ai });
    const vectors = await embedMany(["b", "a", "b"], env, cfg);
    expect(vectors).toEqual([[0, 1], [1, 0], [0, 1]]);
    expect(run).toHaveBeenCalledTimes(1);
    expect(run.mock.calls[0][1].text).toEqual(["b", "a"]);
  });

  it("body90: Workers vectors are copies, not upstream row references", async () => {
    const cfg = { ...DEFAULTS, EMBEDDING_DIM: 2, EMBEDDING_MODEL: "@cf/baai/bge-m3" };
    const upstream = [[1, 0], [0, 1]];
    const run = vi.fn().mockImplementation(async () => ({ data: upstream }));
    const env = makeTestEnv(undefined, { AI: { run } as unknown as Ai });
    const vectors = await embedMany(["a", "b"], env, cfg);
    vectors[0][0] = 99;
    expect(upstream[0][0]).toBe(1);
    expect(vectors[1]).toEqual([0, 1]);
  });

  it("body91: external key is resolved once for every batch of one call", async () => {
    const fn = stubEmbeddingsFetch((input: string[]) => input.map((_, i) => ({ index: i, embedding: [1, 0, 0] })));
    let reads = 0;
    const env = makeTestEnv(undefined, {});
    Object.defineProperty(env, "EMBEDDING_API_KEY", {
      get: () => (++reads === 1 ? "key-one" : "key-two"),
    });
    const texts = Array.from({ length: 26 }, (_, i) => `t${i}`);
    const vectors = await embedMany(texts, env, EXTERNAL);
    expect(vectors).toHaveLength(26);
    expect(fn).toHaveBeenCalledTimes(2);
    const auths = fn.mock.calls.map((c: any) => c[1]?.headers?.Authorization);
    expect(auths).toEqual(["Bearer key-one", "Bearer key-one"]);
  });

  it("body92: batches run with bounded concurrency and caller order is exact", async () => {
    let inFlight = 0;
    let maxInFlight = 0;
    const fn = vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? "{}"));
      const input = body.input as string[];
      inFlight++;
      maxInFlight = Math.max(maxInFlight, inFlight);
      // Later batches finish first: order must come from batch index,
      // not completion order. Vector encodes the text number.
      await new Promise(r => setTimeout(r, 30 - Number(input[0].slice(1)) / 25));
      inFlight--;
      const data = input.map((t, i) => ({ index: i, embedding: [1, Number(t.slice(1)), 0] }));
      return new Response(JSON.stringify({ data }), { status: 200, headers: { "Content-Type": "application/json" } });
    });
    vi.stubGlobal("fetch", fn);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    const texts = Array.from({ length: 150 }, (_, i) => `t${i}`);
    const vectors = await embedMany(texts, env, EXTERNAL);
    expect(fn).toHaveBeenCalledTimes(6);
    expect(maxInFlight).toBeGreaterThan(1);
    expect(maxInFlight).toBeLessThanOrEqual(4);
    expect(vectors).toHaveLength(150);
    expect(vectors.every((v, i) => Math.abs(v[1] / v[0] - i) < 1e-9)).toBe(true);
  });

  it("body93: first batch failure stops remaining batches from starting", async () => {
    const fn = vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? "{}"));
      const input = body.input as string[];
      if (input[0] === "t0") return new Response("bad", { status: 400 });
      await new Promise(r => setTimeout(r, 20));
      const data = input.map((t, i) => ({ index: i, embedding: [1, 0, 0] }));
      return new Response(JSON.stringify({ data }), { status: 200, headers: { "Content-Type": "application/json" } });
    });
    vi.stubGlobal("fetch", fn);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "test-key" });
    const texts = Array.from({ length: 150 }, (_, i) => `t${i}`);
    await expect(embedMany(texts, env, EXTERNAL)).rejects.toThrow("HTTP 400");
    // Only the initial pool of 4 batches started; batches 5-6 never ran.
    expect(fn.mock.calls.length).toBeLessThanOrEqual(4);
  });

  it("body94: first batch failure aborts in-flight batches", async () => {
    const signals: AbortSignal[] = [];
    const fn = vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? "{}"));
      const input = body.input as string[];
      if (init?.signal) signals.push(init.signal);
      if (input[0] === "t0") return new Response("bad", { status: 400 });
      // In-flight batches hang until aborted; without cancellation
      // this embedMany would wait the full 5s (and retry transients).
      await new Promise((_, reject) => {
        init?.signal?.addEventListener("abort", () => reject(init.signal?.reason), { once: true });
        setTimeout(() => reject(new Error("not aborted")), 5000);
      });
      throw new Error("unreachable");
    });
    vi.stubGlobal("fetch", fn);
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "k" });
    const texts = Array.from({ length: 150 }, (_, i) => `t${i}`);
    const started = Date.now();
    await expect(embedMany(texts, env, EXTERNAL)).rejects.toThrow("HTTP 400");
    expect(Date.now() - started).toBeLessThan(2000);
    expect(signals.length).toBeGreaterThan(1);
    expect(signals.every(sig => sig.aborted)).toBe(true);
  });

  it("body95: pool settles in-flight batches and backoff sleep is abortable", async () => {
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "k" });
    const texts = Array.from({ length: 150 }, (_, i) => `t${i}`);
    // Phase 1: siblings ignore the abort signal and finish at 300ms.
    // embedMany must not reject at the 30ms failure while they are
    // still running as orphans.
    let startedCalls = 0;
    let settledCalls = 0;
    const hangFn = vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? "{}"));
      const input = body.input as string[];
      startedCalls++;
      try {
        if (input[0] === "t0") {
          await new Promise(r => setTimeout(r, 30));
          return new Response("bad", { status: 400 });
        }
        await new Promise(r => setTimeout(r, 300));
        const data = input.map((t, i) => ({ index: i, embedding: [1, 0, 0] }));
        return new Response(JSON.stringify({ data }), { status: 200, headers: { "Content-Type": "application/json" } });
      } finally {
        settledCalls++;
      }
    });
    vi.stubGlobal("fetch", hangFn);
    await expect(embedMany(texts, env, EXTERNAL)).rejects.toThrow("HTTP 400");
    expect(startedCalls).toBeLessThanOrEqual(4);
    expect(settledCalls).toBe(startedCalls);
    // Phase 2: siblings sit in 5s Retry-After backoff when the first
    // batch fails. Pool settle must not wait out the backoff — the
    // sleep itself is abortable.
    const busyFn = vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body ?? "{}"));
      const input = body.input as string[];
      if (input[0] === "t0") {
        await new Promise(r => setTimeout(r, 30));
        return new Response("bad", { status: 400 });
      }
      return new Response("busy", { status: 503, headers: { "Retry-After": "5" } });
    });
    vi.stubGlobal("fetch", busyFn);
    const started = Date.now();
    await expect(embedMany(texts, env, EXTERNAL)).rejects.toThrow("HTTP 400");
    expect(Date.now() - started).toBeLessThan(2000);
    expect(busyFn.mock.calls.length).toBeLessThanOrEqual(4);
    // No retry fetch fires after the rejection either.
    const callsAtReject = busyFn.mock.calls.length;
    await new Promise(r => setTimeout(r, 300));
    expect(busyFn.mock.calls.length).toBe(callsAtReject);
  });
});
