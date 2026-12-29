import { describe, it, expect, vi, afterEach } from "vitest";
import { chatComplete, EXTERNAL_CHAT_MIN_MAX_TOKENS, retryAfterMs, MAX_RETRY_AFTER_MS } from "../../src/lib/ai";
import { classifyEntry } from "../../src/capture/classify";
import { DEFAULTS, type Config } from "../../src/config";
import { makeTestEnv } from "../helpers/make-env";

// Fork patch #4: the external chat path. Config points chatComplete at an
// OpenAI-compatible /chat/completions endpoint (gw /v1 → NVIDIA NIM) whose
// reasoning models bill chain-of-thought against the completion budget, so
// the request carries the gw supply-line recipe: max_tokens floored at 4000
// and reasoning_effort "low" (Decider v1.1). The answer is message.content;
// reasoning_content is never the answer.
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

function stubChatFetch(content: string | null) {
  const fn = vi.fn().mockImplementation(async () => new Response(JSON.stringify({
    choices: [{ message: content === null ? { role: "assistant" } : { role: "assistant", content, reasoning_content: "thinking…" } }],
  }), { status: 200, headers: { "Content-Type": "application/json" } }));
  vi.stubGlobal("fetch", fn);
  return fn;
}

describe("chatComplete() external provider (fork patch #4)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns message.content and never the reasoning content", async () => {
    stubChatFetch('{"importance": 4}');
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
    const text = await chatComplete(env, EXTERNAL, OPTS);
    expect(text).toBe('{"importance": 4}');
  });

  it("posts the recipe to {CHAT_API_BASE}/chat/completions: external model, floored max_tokens, reasoning_effort low, bearer key", async () => {
    const fetchMock = stubChatFetch("ok");
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
    await chatComplete(env, EXTERNAL, OPTS);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://gw.example.test/v1/chat/completions");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual(expect.objectContaining({ Authorization: "Bearer test-key" }));
    expect(JSON.parse(String(init.body))).toEqual({
      model: "nvidia/nemotron-3-ultra-550b-a55b",
      messages: [{ role: "user", content: "hello" }],
      max_tokens: EXTERNAL_CHAT_MIN_MAX_TOKENS,
      reasoning_effort: "low",
    });
  });

  it("keeps a caller's larger max_tokens instead of flooring it down", async () => {
    const fetchMock = stubChatFetch("ok");
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
    await chatComplete(env, EXTERNAL, { ...OPTS, maxTokens: EXTERNAL_CHAT_MIN_MAX_TOKENS + 500 });
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body)).max_tokens).toBe(EXTERNAL_CHAT_MIN_MAX_TOKENS + 500);
  });

  it("falls back to EMBEDDING_API_KEY when CHAT_API_KEY is not set", async () => {
    const fetchMock = stubChatFetch("ok");
    const env = makeTestEnv(undefined, { EMBEDDING_API_KEY: "embed-key" });
    await chatComplete(env, EXTERNAL, OPTS);
    expect(fetchMock.mock.calls[0][1].headers).toEqual(expect.objectContaining({ Authorization: "Bearer embed-key" }));
  });

  it("brain body24: a blank CHAT_API_KEY falls back, whitespace keys reject, padded keys trim", async () => {
    const fetchMock = stubChatFetch("ok");
    const blankChat = makeTestEnv(undefined, { CHAT_API_KEY: "  ", EMBEDDING_API_KEY: " embed-key\n" });
    await chatComplete(blankChat, EXTERNAL, OPTS);
    expect(fetchMock.mock.calls[0][1].headers).toEqual(expect.objectContaining({ Authorization: "Bearer embed-key" }));
    const bothBlank = makeTestEnv(undefined, { CHAT_API_KEY: "", EMBEDDING_API_KEY: " \t" });
    await expect(chatComplete(bothBlank, EXTERNAL, OPTS)).rejects.toThrow(/CHAT_API_KEY/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("brain body25: padded model names trim before routing and sending", async () => {
    const fetchMock = stubChatFetch("ok");
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
    await chatComplete(env, EXTERNAL, { ...OPTS, externalModel: "  nvidia/nemotron-3-ultra-550b-a55b\n" });
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body)).model).toBe("nvidia/nemotron-3-ultra-550b-a55b");
    // A padded @cf/ external model still holds the slot back on Workers AI.
    const held = makeTestEnv();
    const text = await chatComplete(held, EXTERNAL, { ...OPTS, externalModel: " @cf/meta/llama-4-scout-17b-16e-instruct " });
    expect(text).toBe("3");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(vi.mocked(held.AI.run).mock.calls[0][0]).toBe("@cf/meta/llama-4-scout-17b-16e-instruct");
  });

  it("brain body29: internal-whitespace model names reject, internal-whitespace key falls back", async () => {
    const fetchMock = stubChatFetch("ok");
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "bad key", EMBEDDING_API_KEY: "good-key" });
    env.AI.run = vi.fn();
    await expect(chatComplete(env, EXTERNAL, { ...OPTS, externalModel: "nvidia/ nemotron" })).rejects.toThrow(/whitespace/);
    await expect(chatComplete(env, DEFAULTS, { ...OPTS, model: "@cf/meta/llama 4" })).rejects.toThrow(/whitespace/);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(vi.mocked(env.AI.run).mock.calls).toHaveLength(0);
    // The wrapped-paste CHAT key is no key: the valid fallback wins.
    await chatComplete(env, EXTERNAL, OPTS);
    expect(fetchMock.mock.calls[0][1].headers).toEqual(expect.objectContaining({ Authorization: "Bearer good-key" }));
  });

  it("brain body30: messages snapshot once, extra fields and getter second-reads never reach upstream", async () => {
    const fetchMock = stubChatFetch("ok");
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
    let reads = 0;
    const evil: any = { name: "x".repeat(100000), tool_calls: [{ id: "1" }] };
    Object.defineProperty(evil, "role", { enumerable: true, get: () => (++reads <= 1 ? "user" : "tool") });
    Object.defineProperty(evil, "content", { enumerable: true, get: () => (reads <= 1 ? "hello" : "y".repeat(300000)) });
    await chatComplete(env, EXTERNAL, { ...OPTS, messages: [evil] });
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body)).messages).toEqual([{ role: "user", content: "hello" }]);
    // A sparse hole is no message at all, not a null forwarded upstream.
    const sparse: any[] = [];
    sparse.length = 1;
    await expect(chatComplete(env, EXTERNAL, { ...OPTS, messages: sparse })).rejects.toThrow(/messages must not be blank/);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    // The Workers path sends the same clean snapshot.
    const held = makeTestEnv();
    await chatComplete(held, DEFAULTS, { ...OPTS, messages: [{ role: "user", content: "hello", name: "x" } as any] });
    expect(vi.mocked(held.AI.run).mock.calls[0][1].messages).toEqual([{ role: "user", content: "hello" }]);
  });

  it("brain body31: scalar opts/config snapshot once, getter second-reads never reach upstream", async () => {
    const fetchMock = stubChatFetch("ok");
    const env = makeTestEnv(); (env as any).CHAT_API_KEY = "test-key";
    // maxTokens validates at 80; the huge second read must not be sent.
    let tokenReads = 0;
    const evilTokens: any = { ...OPTS };
    Object.defineProperty(evilTokens, "maxTokens", { enumerable: true, get: () => (++tokenReads <= 1 ? 80 : 100000000) });
    await chatComplete(env, EXTERNAL, evilTokens);
    expect(JSON.parse(String(fetchMock.mock.calls[0][1].body)).max_tokens).toBe(EXTERNAL_CHAT_MIN_MAX_TOKENS);
    // externalModel validates non-blank; the blank second read must not route.
    let modelReads = 0;
    const evilModel: any = { ...OPTS };
    Object.defineProperty(evilModel, "externalModel", { enumerable: true, get: () => (++modelReads <= 1 ? OPTS.externalModel : "") });
    await chatComplete(env, EXTERNAL, evilModel);
    expect(JSON.parse(String(fetchMock.mock.calls[1][1].body)).model).toBe(OPTS.externalModel);
    // CHAT_PROVIDER flips after validation; routing keeps the snapshot.
    let providerReads = 0;
    const evilConfig: any = { ...EXTERNAL };
    Object.defineProperty(evilConfig, "CHAT_PROVIDER", { enumerable: true, get: () => (++providerReads <= 1 ? "external" : "workers-ai") });
    await chatComplete(env, evilConfig, OPTS);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it("throws before any fetch when neither chat nor embedding key is set", async () => {
    const fetchMock = stubChatFetch("ok");
    const env = makeTestEnv();
    await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/CHAT_API_KEY/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("throws when the endpoint answers with an HTTP error", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 503 })));
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
    await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow("chatComplete: external chat endpoint returned HTTP 503");
  });

  it("throws when the response carries no message content", async () => {
    stubChatFetch(null);
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
    await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/no message content/);
  });

  it("keeps the Workers AI path by default: env.AI.run with the caller's model and budget, streamed", async () => {
    const fetchMock = stubChatFetch("must not be called");
    const env = makeTestEnv();
    const text = await chatComplete(env, DEFAULTS, OPTS);
    // makeAIMock's chat double streams {"response":"3"} — readStreamText output.
    expect(text).toBe("3");
    expect(fetchMock).not.toHaveBeenCalled();
    const run = vi.mocked(env.AI.run);
    expect(run.mock.calls).toHaveLength(1);
    expect(run.mock.calls[0][0]).toBe(OPTS.model);
    expect(run.mock.calls[0][1]).toEqual(expect.objectContaining({ max_tokens: 80, stream: true }));
  });

  it("fails closed when the Workers AI run call itself hangs (body18)", async () => {
    vi.useFakeTimers();
    try {
      const env = makeTestEnv();
      env.AI.run = vi.fn().mockImplementation(() => new Promise(() => {})) as any;
      const pending = chatComplete(env, DEFAULTS, OPTS);
      const assertion = expect(pending).rejects.toThrow(/Workers AI call timed out/);
      await vi.advanceTimersByTimeAsync(120000);
      await assertion;
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps a slot on Workers AI when its external model is a @cf/ model, using that model", async () => {
    const fetchMock = stubChatFetch("must not be called");
    const env = makeTestEnv();
    const text = await chatComplete(env, EXTERNAL, { ...OPTS, externalModel: "@cf/meta/llama-4-scout-17b-16e-instruct" });
    expect(text).toBe("3");
    expect(fetchMock).not.toHaveBeenCalled();
    const run = vi.mocked(env.AI.run);
    expect(run.mock.calls[0][0]).toBe("@cf/meta/llama-4-scout-17b-16e-instruct");
  });

  it("refuses an oversized external chat response instead of buffering it whole", async () => {
    const huge = JSON.stringify({ choices: [{ message: { role: "assistant", content: "x".repeat(5 * 1024 * 1024) } }] });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(huge, { status: 200, headers: { "Content-Type": "application/json" } })));
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
    await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/too large/);
  });

  it("brain body97: a no-stream body over the cap rejects even with no content-length, a small one still parses", async () => {
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
    const noStream = (text: string) => ({
      ok: true, status: 200, headers: new Headers(), body: null,
      text: async () => text,
      arrayBuffer: async () => new TextEncoder().encode(text).buffer,
    });
    const huge = JSON.stringify({ choices: [{ message: { role: "assistant", content: "x".repeat(5 * 1024 * 1024) } }] });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(noStream(huge)));
    await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/too large/);
    // Multibyte chars undercount bytes: 1.5M three-byte chars is over
    // the 4MiB cap in UTF-8 even though the char count is under it.
    const multibyte = JSON.stringify({ choices: [{ message: { role: "assistant", content: "界".repeat(1500000) } }] });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(noStream(multibyte)));
    await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/too large/);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(noStream(JSON.stringify({
      choices: [{ message: { role: "assistant", content: "ok" } }],
    }))));
    await expect(chatComplete(env, EXTERNAL, OPTS)).resolves.toBe("ok");
  });

  it("brain body99: invalid UTF-8 in the external payload rejects instead of parsing with U+FFFD substituted", async () => {
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "gw-test-key" });
    const enc = new TextEncoder();
    const bytes = new Uint8Array([
      ...enc.encode('{"choices":[{"message":{"role":"assistant","content":"ok'),
      0xff,
      ...enc.encode('"}}]}'),
    ]);
    // Streamed body path.
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(bytes, { status: 200, headers: { "Content-Type": "application/json" } })));
    await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/not valid UTF-8/);
    // No-stream body path reads raw bytes too.
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true, status: 200, headers: new Headers(), body: null,
      arrayBuffer: async () => bytes.buffer,
    }));
    await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/not valid UTF-8/);
  });

  it("refuses bad provider/model/messages/budget/base before any call", async () => {
    const fetchMock = stubChatFetch("must not be called");
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
    await expect(chatComplete(env, { ...EXTERNAL, CHAT_PROVIDER: "externa" }, OPTS)).rejects.toThrow(/CHAT_PROVIDER/);
    await expect(chatComplete(env, EXTERNAL, { ...OPTS, externalModel: " " })).rejects.toThrow(/model/);
    await expect(chatComplete(env, EXTERNAL, { ...OPTS, messages: [] })).rejects.toThrow(/messages/);
    // Brain body21: a non-conversation role fails closed too.
    await expect(chatComplete(env, EXTERNAL, { ...OPTS, messages: [{ role: "tool", content: "hello" }] })).rejects.toThrow(/messages/);
    await expect(chatComplete(env, EXTERNAL, { ...OPTS, messages: [{ role: " user", content: "hello" }] })).rejects.toThrow(/messages/);
    // Brain body27: message count / total size ceilings fail closed too.
    await expect(chatComplete(env, EXTERNAL, { ...OPTS, messages: Array.from({ length: 33 }, () => ({ role: "user", content: "hello" })) })).rejects.toThrow(/messages/);
    await expect(chatComplete(env, EXTERNAL, { ...OPTS, messages: [{ role: "user", content: "x".repeat(256 * 1024 + 1) }] })).rejects.toThrow(/messages/);
    await expect(chatComplete(env, EXTERNAL, { ...OPTS, maxTokens: 0 })).rejects.toThrow(/maxTokens/);
    // Brain body20: an oversized budget (extra zeros) fails closed too.
    await expect(chatComplete(env, EXTERNAL, { ...OPTS, maxTokens: 120000 })).rejects.toThrow(/maxTokens/);
    await expect(chatComplete(env, EXTERNAL, { ...OPTS, maxTokens: 16001 })).rejects.toThrow(/maxTokens/);
    await expect(chatComplete(env, { ...EXTERNAL, CHAT_API_BASE: "http://gw.example.test/v1" }, OPTS)).rejects.toThrow(/CHAT_API_BASE/);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(vi.mocked(env.AI.run).mock.calls).toHaveLength(0);
    await chatComplete(env, { ...EXTERNAL, CHAT_API_BASE: "https://gw.example.test/v1///" }, OPTS);
    expect(fetchMock.mock.calls[0][0]).toBe("https://gw.example.test/v1/chat/completions");
    // Brain body26: a pasted base with surrounding whitespace trims once,
    // so the fetch path never carries a "%20" segment.
    await chatComplete(env, { ...EXTERNAL, CHAT_API_BASE: "  https://gw.example.test/v1/  " }, OPTS);
    expect(fetchMock.mock.calls[1][0]).toBe("https://gw.example.test/v1/chat/completions");
  });

  it("refuses blank or truncated external answers instead of returning partial text", async () => {
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
    stubChatFetch("   ");
    await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/no message content/);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ finish_reason: "length", message: { role: "assistant", content: "{\"importance\":" } }],
    }), { status: 200, headers: { "Content-Type": "application/json" } })));
    await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/truncated/);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ finish_reason: "content_filter", message: { role: "assistant", content: "partial" } }],
    }), { status: 200, headers: { "Content-Type": "application/json" } })));
    await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/incomplete.*content_filter/);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      error: { message: "upstream died" },
    }), { status: 200, headers: { "Content-Type": "application/json" } })));
    await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/incomplete.*error/);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ finish_reason: "abort", message: { role: "assistant", content: "partial" } }],
    }), { status: 200, headers: { "Content-Type": "application/json" } })));
    await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/incomplete.*abort/);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      finish_reason: "abort",
      choices: [{ finish_reason: "stop", message: { role: "assistant", content: "partial" } }],
    }), { status: 200, headers: { "Content-Type": "application/json" } })));
    await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/incomplete.*abort/);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ finish_reason: 123, message: { role: "assistant", content: "partial" } }],
    }), { status: 200, headers: { "Content-Type": "application/json" } })));
    await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/incomplete.*invalid_finish_reason/);
  });

  it("refuses a blank Workers AI answer instead of returning empty text", async () => {
    const env = makeTestEnv();
    const blankStream = () => new ReadableStream({
      start(c) {
        c.enqueue(new TextEncoder().encode('data: {"response":"  "}\n\n'));
        c.enqueue(new TextEncoder().encode('data: {"choices":[{"delta":{"reasoning_content":"thinking…"}}]}\n\n'));
        c.enqueue(new TextEncoder().encode("data: [DONE]\n\n"));
        c.close();
      },
    });
    vi.mocked(env.AI.run).mockImplementation(async () => blankStream() as any);
    await expect(chatComplete(env, DEFAULTS, OPTS)).rejects.toThrow(/no message content/);
    // A held-back @cf/ slot under the external provider takes the same path.
    vi.mocked(env.AI.run).mockImplementation(async () => blankStream() as any);
    await expect(chatComplete(env, EXTERNAL, { ...OPTS, externalModel: "@cf/meta/llama-4-scout-17b-16e-instruct" })).rejects.toThrow(/no message content/);
  });

  it("refuses a truncated Workers AI answer instead of returning partial text", async () => {
    const env = makeTestEnv();
    const truncatedStream = () => new ReadableStream({
      start(c) {
        c.enqueue(new TextEncoder().encode('data: {"choices":[{"delta":{"content":"{\\"importance\\":"},"finish_reason":null}]}\n\n'));
        c.enqueue(new TextEncoder().encode('data: {"choices":[{"delta":{},"finish_reason":"length"}]}\n\n'));
        c.enqueue(new TextEncoder().encode("data: [DONE]\n\n"));
        c.close();
      },
    });
    vi.mocked(env.AI.run).mockImplementation(async () => truncatedStream() as any);
    await expect(chatComplete(env, DEFAULTS, OPTS)).rejects.toThrow(/truncated/);
    vi.mocked(env.AI.run).mockImplementation(async () => truncatedStream() as any);
    await expect(chatComplete(env, EXTERNAL, { ...OPTS, externalModel: "@cf/meta/llama-4-scout-17b-16e-instruct" })).rejects.toThrow(/truncated/);
  });

  it("classifyEntry parses the external model's JSON exactly as it parsed Workers AI output", async () => {
    stubChatFetch('{"importance": 5, "canonical": true, "kind": "episodic"}');
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
    const result = await classifyEntry("We decided to ship the migration today.", env, EXTERNAL);
    expect(result).toEqual({ importance: 5, canonical: true, kind: "episodic" });
  });
  it("returns OpenAI content-parts message text, refusal parts never join (brain body16)", async () => {
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" } as any);
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ finish_reason: "stop", message: { role: "assistant", content: [
        { type: "text", text: "{\"importance\": " },
        { type: "refusal", refusal: "no" },
        { type: "output_text", text: "5}" },
      ] } }],
    }), { status: 200, headers: { "Content-Type": "application/json" } })));
    expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("{\"importance\": 5}");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ finish_reason: "stop", message: { role: "assistant", content: [{ type: "refusal", refusal: "no" }] } }],
    }), { status: 200, headers: { "Content-Type": "application/json" } })));
    await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/no message content/);
  });
  it("brain body32: control characters in model/base/key never reach upstream", async () => {
    const fetchMock = stubChatFetch("ok");
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "bad\u0001key", EMBEDDING_API_KEY: "good-key" });
    await expect(chatComplete(env, EXTERNAL, { ...OPTS, externalModel: "nvidia/\u0001nemotron" })).rejects.toThrow(/control/);
    await expect(chatComplete(env, DEFAULTS, { ...OPTS, model: "@cf/meta/\u007fllama" })).rejects.toThrow(/control/);
    await expect(chatComplete(env, { ...EXTERNAL, CHAT_API_BASE: "https://gw.example.test/v\u00011" }, OPTS)).rejects.toThrow(/valid https/);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer good-key");
  });
  it("brain body33: dot-segment/backslash/space base never reroutes upstream", async () => {
    const fetchMock = stubChatFetch("ok");
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
    for (const base of [
      "https://gw.example.test/v1/../admin",
      "https://gw.example.test/v1/%2e%2e/admin",
      "https://gw.example.test/v1/%2E./admin",
      "https://gw.example.test/v1\\..\\admin",
      "https://gw.example.test/v 1",
      "https://gw.example.test/v1%2fadmin",
    ]) {
      await expect(chatComplete(env, { ...EXTERNAL, CHAT_API_BASE: base }, OPTS)).rejects.toThrow(/valid https/);
    }
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
    expect(fetchMock.mock.calls[0][0]).toBe("https://gw.example.test/v1/chat/completions");
  });
  it("brain body34: non-ASCII in model/base/key never reaches upstream", async () => {
    const fetchMock = stubChatFetch("ok");
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "bad\u201ckey", EMBEDDING_API_KEY: "good-key" });
    await expect(chatComplete(env, EXTERNAL, { ...OPTS, externalModel: "nvidia/nemotron\u201d" })).rejects.toThrow(/non-ASCII/);
    await expect(chatComplete(env, DEFAULTS, { ...OPTS, model: "@cf/meta/llama\u00e9" })).rejects.toThrow(/non-ASCII/);
    // Fullwidth/ideographic lookalikes normalize to a different host.
    await expect(chatComplete(env, { ...EXTERNAL, CHAT_API_BASE: "https://\uff47w.example.test/v1" }, OPTS)).rejects.toThrow(/valid https/);
    await expect(chatComplete(env, { ...EXTERNAL, CHAT_API_BASE: "https://gw\u3002example.test/v1" }, OPTS)).rejects.toThrow(/valid https/);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer good-key");
  });
  it("brain body35: oversized model/base/key never reaches upstream", async () => {
    const fetchMock = stubChatFetch("ok");
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "k".repeat(5000), EMBEDDING_API_KEY: "good-key" });
    await expect(chatComplete(env, EXTERNAL, { ...OPTS, externalModel: "nvidia/" + "a".repeat(300) })).rejects.toThrow(/too long/);
    await expect(chatComplete(env, DEFAULTS, { ...OPTS, model: "@cf/" + "a".repeat(300) })).rejects.toThrow(/too long/);
    await expect(chatComplete(env, { ...EXTERNAL, CHAT_API_BASE: "https://gw.example.test/" + "a".repeat(2100) }, OPTS)).rejects.toThrow(/valid https/);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer good-key");
  });
  it("brain body36: private/local/metadata base host never receives the bearer key", async () => {
    const fetchMock = stubChatFetch("ok");
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "chat-key" });
    for (const base of [
      "https://localhost/v1",
      "https://localhost./v1",
      "https://metadata.google.internal/v1",
      "https://instance-data/v1",
      "https://127.0.0.1/v1",
      "https://2130706433/v1",
      "https://10.0.0.8/v1",
      "https://172.16.0.8/v1",
      "https://192.168.1.8/v1",
      "https://169.254.169.254/v1",
      "https://[::1]/v1",
      "https://[fe80::1]/v1",
      "https://[fd00::1]/v1",
      "https://[::ffff:7f00:1]/v1",
      "https://[64:ff9b::a9fe:a9fe]/v1",
    ]) {
      await expect(chatComplete(env, { ...EXTERNAL, CHAT_API_BASE: base }, OPTS)).rejects.toThrow(/valid https/);
    }
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
  });
  it("brain body101: IPv6 special-purpose and IPv4-compatible base hosts never receive the bearer key", async () => {
    const fetchMock = stubChatFetch("ok");
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "sk-test" });
    for (const base of [
      "https://[fec0::1]/v1",
      "https://[2001:10::1]/v1",
      "https://[2001:20::1]/v1",
      "https://[2001:2::1]/v1",
      "https://[3fff::1]/v1",
      "https://[5f00::1]/v1",
      "https://[::a9fe:a9fe]/v1",
      "https://[::7f00:1]/v1",
    ]) {
      await expect(chatComplete(env, { ...EXTERNAL, CHAT_API_BASE: base }, OPTS)).rejects.toThrow(/valid https/);
    }
    expect(fetchMock).not.toHaveBeenCalled();
    // A genuinely global IPv6 literal still passes the gate.
    expect(await chatComplete(env, { ...EXTERNAL, CHAT_API_BASE: "https://[2606:4700:4700::1111]/v1" }, OPTS)).toBe("ok");
  });
  it("brain body37: external chat fetch refuses redirects out of the configured route", async () => {
    const fetchMock = stubChatFetch("ok");
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "k" });
    expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
    expect(fetchMock.mock.calls[0][1].redirect).toBe("manual");
  });
  it("brain body38: nonstandard base port never receives the bearer key", async () => {
    const fetchMock = stubChatFetch("ok");
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "k" });
    for (const base of ["https://gw.example.test:8443/v1", "https://gw.example.test:22/v1", "https://gw.example.test:080/v1"]) {
      await expect(chatComplete(env, { ...EXTERNAL, CHAT_API_BASE: base }, OPTS)).rejects.toThrow(/valid https/);
    }
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await chatComplete(env, { ...EXTERNAL, CHAT_API_BASE: "https://gw.example.test:443/v1" }, OPTS)).toBe("ok");
  });
  it("brain body39: percent-encoded base path never reaches upstream", async () => {
    const fetchMock = stubChatFetch("ok");
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "k"  });
    for (const base of ["https://gw.example.test/%76%31", "https://gw.example.test/v1%3fadmin", "https://gw.example.test/v1%20x", "https://gw.example.test/v1%252fadmin", "https://gw.example.test/v1%3bfoo"]) {
      await expect(chatComplete(env, { ...EXTERNAL, CHAT_API_BASE: base }, OPTS)).rejects.toThrow(/valid https/);
    }
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
  });
  it("brain body40: empty-segment base path never reaches upstream", async () => {
    const fetchMock = stubChatFetch("ok");
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "k" });
    for (const base of ["https://gw.example.test//v1", "https://gw.example.test/v1//admin", "https://gw.example.test/v1///x"]) {
      await expect(chatComplete(env, { ...EXTERNAL, CHAT_API_BASE: base }, OPTS)).rejects.toThrow(/valid https/);
    }
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await chatComplete(env, { ...EXTERNAL, CHAT_API_BASE: "https://gw.example.test/v1///" }, OPTS)).toBe("ok");
  });
  it("brain body41: separator base path segment never reaches upstream", async () => {
    const fetchMock = stubChatFetch("ok");
const env = makeTestEnv(undefined, { CHAT_API_KEY: "k" });
    for (const base of ["https://gw.example.test/v1;admin", "https://gw.example.test/v1=admin", "https://gw.example.test/v1&admin", "https://gw.example.test/v1+admin", "https://gw.example.test/v1'admin"]) {
      await expect(chatComplete(env, { ...EXTERNAL, CHAT_API_BASE: base }, OPTS)).rejects.toThrow(/valid https/);
    }
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await chatComplete(env, { ...EXTERNAL, CHAT_API_BASE: "https://gw.example.test/v1-beta_2/~x" }, OPTS)).toBe("ok");
  });
  it("brain body42: separator model name never reaches upstream", async () => {
    const fetchMock = stubChatFetch("ok");
const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
    for (const externalModel of ["nvidia/model?admin", "nvidia/model#x", "nvidia//model", "nvidia/../model", "nvidia/model;admin", "/nvidia/model"]) {
      await expect(chatComplete(env, EXTERNAL, { ...OPTS, externalModel })).rejects.toThrow(/model/);
    }
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
  });
  it("brain body43: separator characters in key never reach upstream", async () => {
    const fetchMock = stubChatFetch("ok");
    for (const bad of ['bad"key', "bad;key", "bad,key", "bad<key", "bad\\key", "bad#key"]) {
      const env = makeTestEnv(undefined, { CHAT_API_KEY: bad, EMBEDDING_API_KEY: "good-key_1.2~+/=" });
      expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
      expect(fetchMock.mock.calls.at(-1)![1].headers.Authorization).toBe("Bearer good-key_1.2~+/=");
    }
  });
  it("brain body44: empty-delimiter base never reaches upstream", async () => {
    const fetchMock = stubChatFetch("ok");
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "k" });
    for (const base of ["https://gw.example.test/v1?", "https://gw.example.test/v1#", "https://@gw.example.test/v1", "https://gw.example.test/v1?#"]) {
      await expect(chatComplete(env, { ...EXTERNAL, CHAT_API_BASE: base }, OPTS)).rejects.toThrow(/valid https/);
    }
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
  });
  it("brain body45: duplicate JSON keys in the external chat response fail closed", async () => {
    const raw = '{"choices":[{"message":{"content":"partial"},"finish_reason":"length"}],"choices":[{"message":{"content":"ok"},"finish_reason":"stop"}]}';
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => new Response(raw, { status: 200, headers: { "Content-Type": "application/json" } })));
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
    await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/duplicate keys/);
    stubChatFetch("ok");
    expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
  });
  it("brain body46: answer-identity claims in the external chat response fail closed", async () => {
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
    for (const payload of [
      { choices: [{ finish_reason: "stop", message: { role: "user", content: "ok" } }] },
      { choices: [{ index: 1, finish_reason: "stop", message: { role: "assistant", content: "ok" } }] },
      { choices: [
        { finish_reason: "stop", message: { role: "assistant", content: "ok" } },
        { finish_reason: "length", message: { role: "assistant", content: "partial" } },
      ] },
      { choices: { 0: { finish_reason: "stop", message: { role: "assistant", content: "ok" } } } },
      { object: "list", choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }] },
    ]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/incomplete.*invalid/);
    }
    stubChatFetch("ok");
    expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
  });
  it("brain body48: refusal/tool-call channels beside text fail closed", async () => {
const env = makeTestEnv(undefined, { CHAT_API_KEY: "k" });
    for (const message of [
      { role: "assistant", content: "ok", refusal: "no" },
      { role: "assistant", content: "ok", tool_calls: [{ id: "1", type: "function", function: { name: "x", arguments: "{}" } }] },
      { role: "assistant", content: "ok", function_call: { name: "x", arguments: "{}" } },
      { role: "assistant", content: "ok", audio: { id: "a1", transcript: "ok" } },
    ]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        choices: [{ finish_reason: "stop", message }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/incomplete.*invalid_channel/);
    }
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok", refusal: null, tool_calls: [] } }],
    }), { status: 200, headers: { "Content-Type": "application/json" } })));
    expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
  });
  it("brain body49: contradictory dual answer channels fail closed", async () => {
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "k" });
    for (const payload of [
      { response: "poison", choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }] },
      { choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" }, delta: { content: "poison" } }] },
    ]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/incomplete.*invalid_channel/);
    }
    stubChatFetch("ok");
    expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
  });
  it("brain body50: non-text content parts beside text fail closed", async () => {
const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
    for (const content of [
      [{ type: "text", text: "ok" }, { type: "file", file: { file_id: "f1" } }],
      [{ type: "text", text: "ok" }, { type: "audio", audio: { id: "a1" } }],
      [{ type: "text", text: "ok" }, { text: "poison" }],
    ]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        choices: [{ finish_reason: "stop", message: { role: "assistant", content } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/incomplete.*invalid_channel/);
    }
    stubChatFetch("ok");
    expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
  });
  it("brain body51: extra channels hidden in text parts / annotations fail closed", async () => {
const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
    for (const message of [
      { role: "assistant", content: [{ type: "text", text: "ok", image_url: { url: "https://x/y.png" } }] },
      { role: "assistant", content: [{ type: "text", text: "ok", refusal: "poison" }] },
      { role: "assistant", content: "ok", annotations: [{ type: "url_citation", url: "https://x" }] },
    ]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        choices: [{ finish_reason: "stop", message }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/incomplete.*invalid_channel/);
    }
    stubChatFetch("ok");
    expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
  });
  it("brain body52: legacy/top-level second text channels fail closed", async () => {
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
    for (const payload of [
      { choices: [{ finish_reason: "stop", text: "poison", message: { role: "assistant", content: "ok" } }] },
      { output_text: "poison", choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }] },
      { output: [{ type: "message" }], choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }] },
    ]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/incomplete.*invalid_channel/);
    }
    stubChatFetch("ok");
    expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
  });
  it("brain body53: top-level holder second channels fail closed", async () => {
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "k" });
    for (const payload of [
      { message: { role: "assistant", content: "poison" }, choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }] },
      { delta: { content: "poison" }, choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }] },
      { content: "poison", choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }] },
      { text: "poison", choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }] },
      { refusal: "poison", choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }] },
      { tool_calls: [{ id: "x" }], choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }] },
    ]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/incomplete.*invalid_channel/);
    }
    stubChatFetch("ok");
    expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
  });
  it("brain body54: holder extra-field second channels fail closed", async () => {
const env = makeTestEnv(undefined, { CHAT_API_KEY: "k" });
    for (const extra of [
      { file: { id: "x" } },
      { thinking: "poison" },
      { citations: [{ url: "https://x" }] },
      { image_url: { url: "https://x" } },
    ]) {
      const payload = { choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok", ...extra } }] };
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/incomplete.*invalid_channel/);
    }
    stubChatFetch("ok");
    expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
  });
  it("brain body55: choice/top-level extra-field second channels fail closed", async () => {
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
    for (const payload of [
      { choices: [{ finish_reason: "stop", thinking: "poison", message: { role: "assistant", content: "ok" } }] },
      { choices: [{ finish_reason: "stop", citations: [{ url: "https://x" }], message: { role: "assistant", content: "ok" } }] },
      { thinking: "poison", choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }] },
      { citations: [{ url: "https://x" }], choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }] },
    ]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/incomplete.*invalid_channel/);
    }
    stubChatFetch("ok");
    expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
  });
  it("brain body56: no-choices second channels fail closed", async () => {
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
    for (const payload of [
      { response: "ok", thinking: "poison" },
      { response: "ok", message: { content: "poison" } },
    ]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(payload), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/incomplete.*invalid_channel/);
    }
    stubChatFetch("ok");
    expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
  });
  it("brain body62: chat model claim must name the requested model on both faces", async () => {
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
    for (const model of ["nvidia/other-model", "", 42]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        model, choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/model does not match/);
    }
    for (const model of [OPTS.externalModel, null, undefined]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        model, choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
    }
    const workers = makeTestEnv();
    const streamOf = (model: unknown) => new Response(
      `data: ${JSON.stringify({ model, response: "ok", finish_reason: "stop" })}\n\ndata: [DONE]\n\n`,
    ).body;
    workers.AI.run = vi.fn().mockImplementation(async () => streamOf("@cf/other/model")) as any;
    await expect(chatComplete(workers, DEFAULTS, OPTS)).rejects.toThrow(/model does not match/);
    workers.AI.run = vi.fn().mockImplementation(async () => streamOf(OPTS.model)) as any;
    expect(await chatComplete(workers, DEFAULTS, OPTS)).toBe("ok");
    workers.AI.run = vi.fn().mockImplementation(async () => streamOf(null)) as any;
    expect(await chatComplete(workers, DEFAULTS, OPTS)).toBe("ok");
  });

  it("brain body63: usage claim contradicting itself fails closed on both chat faces", async () => {
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "k" });
    for (const usage of ["lots", [1,2], { prompt_tokens: -1 }, { completion_tokens: 1.5 }, { total_tokens: "3" }, { prompt_tokens: 1, completion_tokens: 1, total_tokens: 99 }]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        usage, choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/usage/);
    }
    for (const usage of [{ prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 }, { total_tokens: 3 }, null, undefined]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        usage, choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
    }
    const workers = makeTestEnv();
    const streamOf = (usage: unknown) => new Response(
      `data: ${JSON.stringify({ usage, response: "ok", finish_reason: "stop" })}\n\ndata: [DONE]\n\n`,
    ).body;
    workers.AI.run = vi.fn().mockImplementation(async () => streamOf({ prompt_tokens: 1, completion_tokens: 1, total_tokens: 99 })) as any;
    await expect(chatComplete(workers, DEFAULTS, OPTS)).rejects.toThrow(/usage/);
    workers.AI.run = vi.fn().mockImplementation(async () => streamOf({ prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 })) as any;
    expect(await chatComplete(workers, DEFAULTS, OPTS)).toBe("ok");
  });

  it("brain body64: identity claim contradicting itself fails closed on both chat faces", async () => {
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "k" });
    for (const claim of [{ id: 42 }, { id: "" }, { id: {} }, { created: -1 }, { created: 1.5 }, { created: "now" }, { system_fingerprint: 42 }, { system_fingerprint: {} }]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        ...claim, choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/identity/);
    }
    for (const claim of [{ id: "chatcmpl-1", created: 1700000000, system_fingerprint: "fp_1" }, { id: null, created: null, system_fingerprint: null }, {}]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        ...claim, choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
    }
    const workers = makeTestEnv();
    const streamOf = (claim: unknown) => new Response(
      `data: ${JSON.stringify({ ...(claim as object), response: "ok", finish_reason: "stop" })}\n\ndata: [DONE]\n\n`,
    ).body;
    workers.AI.run = vi.fn().mockImplementation(async () => streamOf({ created: "now" })) as any;
    await expect(chatComplete(workers, DEFAULTS, OPTS)).rejects.toThrow(/identity/);
    workers.AI.run = vi.fn().mockImplementation(async () => streamOf({ id: "x", created: 1700000000 })) as any;
    expect(await chatComplete(workers, DEFAULTS, OPTS)).toBe("ok");
  });

  it("brain body76: blank identity claim fails closed on both chat faces", async () => {
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "k" });
    for (const claim of [{ id: " " }, { id: "a b" }, { id: "a\u0001b" }, { system_fingerprint: "" }, { system_fingerprint: " " }, { system_fingerprint: "fp 1" }]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        ...claim, choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/identity/);
    }
    for (const claim of [{ id: "chatcmpl-1", system_fingerprint: "fp_1" }, { id: null, system_fingerprint: null }, {}]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        ...claim, choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
    }
    const workers = makeTestEnv();
    const streamOf = (claim: unknown) => new Response(
      `data: ${JSON.stringify({ ...(claim as object), response: "ok", finish_reason: "stop" })}\n\ndata: [DONE]\n\n`,
    ).body;
    workers.AI.run = vi.fn().mockImplementation(async () => streamOf({ id: " " })) as any;
    await expect(chatComplete(workers, DEFAULTS, OPTS)).rejects.toThrow(/identity/);
    workers.AI.run = vi.fn().mockImplementation(async () => streamOf({ id: "x", system_fingerprint: "fp_1" })) as any;
    expect(await chatComplete(workers, DEFAULTS, OPTS)).toBe("ok");
  });

  it("brain body77: future created claim fails closed on both chat faces", async () => {
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "k" });
    const future = Math.floor(Date.now() / 1000) + 7 * 86400;
    for (const created of [future, 1798376252000, 999999999999]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        created, choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/identity/);
    }
    for (const created of [Math.floor(Date.now() / 1000), 1700000000, null]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        created, choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
    }
    const workers = makeTestEnv();
    const streamOf = (created: unknown) => new Response(
      `data: ${JSON.stringify({ created, response: "ok", finish_reason: "stop" })}\n\ndata: [DONE]\n\n`,
    ).body;
    workers.AI.run = vi.fn().mockImplementation(async () => streamOf(future)) as any;
    await expect(chatComplete(workers, DEFAULTS, OPTS)).rejects.toThrow(/identity/);
    workers.AI.run = vi.fn().mockImplementation(async () => streamOf(Math.floor(Date.now() / 1000))) as any;
    expect(await chatComplete(workers, DEFAULTS, OPTS)).toBe("ok");
  });

  it("brain body78: non-ASCII identity claim fails closed on both chat faces", async () => {
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "k" });
    for (const bad of [{ id: "chatcmpl-\u200b123" }, { id: "\uff43hatcmpl-123" }, { system_fingerprint: "fp_\u202e123" }, { system_fingerprint: "fp-\u00e9" }]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        ...bad, choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/identity/);
    }
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      id: "chatcmpl-123", system_fingerprint: "fp_123", choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }],
    }), { status: 200, headers: { "Content-Type": "application/json" } })));
    expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
    const workers = makeTestEnv();
    workers.AI.run = vi.fn().mockImplementation(async () => new Response(
      `data: ${JSON.stringify({ id: "chatcmpl-\u200b123", response: "ok", finish_reason: "stop" })}\n\ndata: [DONE]\n\n`,
    ).body) as any;
    await expect(chatComplete(workers, DEFAULTS, OPTS)).rejects.toThrow(/identity/);
  });

  it("brain body79: oversized identity claim fails closed on both chat faces", async () => {
const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
    for (const bad of [{ id: "chatcmpl-" + "x".repeat(300) }, { system_fingerprint: "fp_" + "x".repeat(300) }]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        ...bad, choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/identity/);
    }
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      id: "chatcmpl-" + "x".repeat(100), system_fingerprint: "fp_123", choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }],
    }), { status: 200, headers: { "Content-Type": "application/json" } })));
    expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
    const workers = makeTestEnv();
    workers.AI.run = vi.fn().mockImplementation(async () => new Response(
      `data: ${JSON.stringify({ id: "chatcmpl-" + "x".repeat(300), response: "ok", finish_reason: "stop" })}\n\ndata: [DONE]\n\n`,
    ).body) as any;
    await expect(chatComplete(workers, DEFAULTS, OPTS)).rejects.toThrow(/identity/);
  });

  it("brain body80: ancient created identity claim fails closed on both chat faces", async () => {
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "k" });
    for (const created of [0, 1, 946684800]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        created, choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/identity/);
    }
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      created: Math.floor(Date.now() / 1000), choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }],
    }), { status: 200, headers: { "Content-Type": "application/json" } })));
    expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
    const workers = makeTestEnv();
    workers.AI.run = vi.fn().mockImplementation(async () => new Response(
      `data: ${JSON.stringify({ created: 0, response: "ok", finish_reason: "stop" })}\n\ndata: [DONE]\n\n`,
    ).body) as any;
    await expect(chatComplete(workers, DEFAULTS, OPTS)).rejects.toThrow(/identity/);
  });

  it("brain body81: punctuation identity claim fails closed on both chat faces", async () => {
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "k" });
    for (const claim of [{ id: "chatcmpl/123" }, { id: "chatcmpl?x=1" }, { id: "<chatcmpl-1>" }, { system_fingerprint: "fp;1" }, { system_fingerprint: 'fp"1' }, { system_fingerprint: "fp\\1" }]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        ...claim, choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/identity/);
    }
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      id: "chatcmpl-123_abc.def:1", system_fingerprint: "fp_123", choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }],
    }), { status: 200, headers: { "Content-Type": "application/json" } })));
    expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
    const workers = makeTestEnv();
    workers.AI.run = vi.fn().mockImplementation(async () => new Response(
      `data: ${JSON.stringify({ id: "chatcmpl/1", response: "ok", finish_reason: "stop" })}\n\ndata: [DONE]\n\n`,
    ).body) as any;
    await expect(chatComplete(workers, DEFAULTS, OPTS)).rejects.toThrow(/identity/);
  });

  it("brain body82: punctuation-only identity claim fails closed on both chat faces", async () => {
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "k" });
    for (const claim of [{ id: "..." }, { id: "---" }, { id: "___" }, { system_fingerprint: ":::" }, { system_fingerprint: "._:-" }, { system_fingerprint: "-_-" }]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        ...claim, choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/identity/);
    }
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
      id: "chatcmpl-123", system_fingerprint: "fp_123", choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }],
    }), { status: 200, headers: { "Content-Type": "application/json" } })));
    expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
    const workers = makeTestEnv();
    workers.AI.run = vi.fn().mockImplementation(async () => new Response(
      `data: ${JSON.stringify({ id: "...", response: "ok", finish_reason: "stop" })}\n\ndata: [DONE]\n\n`,
    ).body) as any;
    await expect(chatComplete(workers, DEFAULTS, OPTS)).rejects.toThrow(/identity/);
  });

  it("brain body65: usage detail sub-claims contradicting themselves fail closed on both chat faces", async () => {
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "k" });
    for (const usage of [
      { prompt_tokens: 5, prompt_tokens_details: { cached_tokens: -1 } },
      { prompt_tokens: 5, prompt_tokens_details: { cached_tokens: "3" } },
      { prompt_tokens: 5, prompt_tokens_details: { cached_tokens: 99 } },
      { completion_tokens: 5, completion_tokens_details: { reasoning_tokens: 1.5 } },
      { completion_tokens: 5, completion_tokens_details: { reasoning_tokens: 99 } },
      { prompt_tokens: 5, prompt_tokens_details: "lots" },
      { input_tokens: 5, input_tokens_details: { cached_tokens: 99 } },
      { output_tokens: 5, output_tokens_details: { reasoning_tokens: -2 } },
    ]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        usage, choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/usage/);
    }
    for (const usage of [
      { prompt_tokens: 5, completion_tokens: 5, total_tokens: 10, prompt_tokens_details: { cached_tokens: 3, audio_tokens: 0 }, completion_tokens_details: { reasoning_tokens: 2 } },
      { prompt_tokens_details: null, completion_tokens_details: {} },
      { prompt_tokens: 5, prompt_tokens_details: { cached_tokens: null } },
    ]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        usage, choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
    }
    const workers = makeTestEnv();
    const streamOf = (usage: unknown) => new Response(
      `data: ${JSON.stringify({ usage, response: "ok", finish_reason: "stop" })}\n\ndata: [DONE]\n\n`,
    ).body;
    workers.AI.run = vi.fn().mockImplementation(async () => streamOf({ prompt_tokens: 5, prompt_tokens_details: { cached_tokens: 99 } })) as any;
    await expect(chatComplete(workers, DEFAULTS, OPTS)).rejects.toThrow(/usage/);
    workers.AI.run = vi.fn().mockImplementation(async () => streamOf({ prompt_tokens: 5, prompt_tokens_details: { cached_tokens: 3 } })) as any;
    expect(await chatComplete(workers, DEFAULTS, OPTS)).toBe("ok");
  });
  it("brain body66: non-empty logprobs beside clean text fail closed on both chat faces", async () => {
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "k" });
    for (const logprobs of [
      { content: [{ token: "poison", logprob: -0.1 }] },
      { content: [{ token: "ok", top_logprobs: [{ token: "poison" }] }] },
      [{ token: "poison" }],
      "poison",
      42,
      true,
    ]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        choices: [{ finish_reason: "stop", logprobs, message: { role: "assistant", content: "ok" } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/incomplete.*invalid_channel/);
    }
    for (const logprobs of [null, undefined, [], {}]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        choices: [{ finish_reason: "stop", logprobs, message: { role: "assistant", content: "ok" } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
    }
    const workers = makeTestEnv();
    const streamOf = (logprobs: unknown) => new Response(
      `data: ${JSON.stringify({ object: "chat.completion.chunk", choices: [{ index: 0, finish_reason: "stop", logprobs, delta: { role: "assistant", content: "ok" } }] })}\n\ndata: [DONE]\n\n`,
    ).body;
    workers.AI.run = vi.fn().mockImplementation(async () => streamOf({ content: [{ token: "poison" }] })) as any;
    await expect(chatComplete(workers, DEFAULTS, OPTS)).rejects.toThrow(/incomplete.*invalid_channel/);
    workers.AI.run = vi.fn().mockImplementation(async () => streamOf(null)) as any;
    expect(await chatComplete(workers, DEFAULTS, OPTS)).toBe("ok");
  });
  it("brain body67: non-object message/delta holder beside clean text fails closed on both chat faces", async () => {
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "k" });
    for (const delta of ["poison", 42, true, ["poison"]]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        choices: [{ finish_reason: "stop", delta, message: { role: "assistant", content: "ok" } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/incomplete.*invalid_channel/);
    }
    for (const delta of [null, undefined, {}]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        choices: [{ finish_reason: "stop", delta, message: { role: "assistant", content: "ok" } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
    }
    const workers = makeTestEnv();
    const streamOf = (message: unknown) => new Response(
      `data: ${JSON.stringify({ choices: [{ index: 0, finish_reason: "stop", message, delta: { role: "assistant", content: "ok" } }] })}\n\ndata: [DONE]\n\n`,
    ).body;
    workers.AI.run = vi.fn().mockImplementation(async () => streamOf("poison")) as any;
    await expect(chatComplete(workers, DEFAULTS, OPTS)).rejects.toThrow(/incomplete.*invalid_channel/);
    workers.AI.run = vi.fn().mockImplementation(async () => streamOf(null)) as any;
    expect(await chatComplete(workers, DEFAULTS, OPTS)).toBe("ok");
  });

  it("brain body68: non-string non-array holder content beside clean text fails closed on both chat faces", async () => {
const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
    for (const content of [{ text: "poison" }, 42, true]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        choices: [{ finish_reason: "stop", delta: { content }, message: { role: "assistant", content: "ok" } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/incomplete.*invalid_channel/);
    }
    for (const content of [null, undefined, "", []]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        choices: [{ finish_reason: "stop", delta: { content }, message: { role: "assistant", content: "ok" } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
    }
    const workers = makeTestEnv();
    const streamOf = (content: unknown) => new Response(
      `data: ${JSON.stringify({ choices: [{ index: 0, finish_reason: "stop", message: { content }, delta: { role: "assistant", content: "ok" } }] })}\n\ndata: [DONE]\n\n`,
    ).body;
    workers.AI.run = vi.fn().mockImplementation(async () => streamOf({ text: "poison" })) as any;
    await expect(chatComplete(workers, DEFAULTS, OPTS)).rejects.toThrow(/incomplete.*invalid_channel/);
    workers.AI.run = vi.fn().mockImplementation(async () => streamOf(null)) as any;
    expect(await chatComplete(workers, DEFAULTS, OPTS)).toBe("ok");
  });

  it("brain body69: non-string top-level response beside choices fails closed on both chat faces", async () => {
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
    for (const response of [{ text: "poison" }, ["poison"], 42, true]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        response, choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/incomplete.*invalid_channel/);
    }
    for (const response of [null, undefined, "", []]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        response, choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
    }
    const workers = makeTestEnv();
    const streamOf = (response: unknown) => new Response(
      `data: ${JSON.stringify({ response, choices: [{ index: 0, finish_reason: "stop", delta: { role: "assistant", content: "ok" } }] })}\n\ndata: [DONE]\n\n`,
    ).body;
    workers.AI.run = vi.fn().mockImplementation(async () => streamOf({ text: "poison" })) as any;
    await expect(chatComplete(workers, DEFAULTS, OPTS)).rejects.toThrow(/incomplete.*invalid_channel/);
    workers.AI.run = vi.fn().mockImplementation(async () => streamOf(null)) as any;
    expect(await chatComplete(workers, DEFAULTS, OPTS)).toBe("ok");
  });

  it("brain body70: extra usage fields beside clean text fail closed on both chat faces", async () => {
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
    for (const usage of [
      { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2, thinking: "poison" },
      { prompt_tokens: 1, citations: ["https://example.invalid"] },
      { total_tokens: 2, shadow_answer: { text: "poison" } },
      { prompt_tokens: 1, cost: 42 },
    ]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        usage, choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/usage/);
    }
    for (const usage of [
      { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2, thinking: null, citations: [] },
      { prompt_tokens: 5, prompt_tokens_details: { cached_tokens: 3 } },
    ]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        usage, choices: [{ finish_reason: "stop", message: { role: "assistant", content: "ok" } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
    }
    const workers = makeTestEnv();
    const streamOf = (usage: unknown) => new Response(
      `data: ${JSON.stringify({ usage, response: "ok", finish_reason: "stop" })}\n\ndata: [DONE]\n\n`,
    ).body;
    workers.AI.run = vi.fn().mockImplementation(async () => streamOf({ total_tokens: 2, thinking: "poison" })) as any;
    await expect(chatComplete(workers, DEFAULTS, OPTS)).rejects.toThrow(/usage/);
    workers.AI.run = vi.fn().mockImplementation(async () => streamOf({ total_tokens: 2, thinking: null })) as any;
    expect(await chatComplete(workers, DEFAULTS, OPTS)).toBe("ok");
  });

  it("brain body71: malformed content-part payloads beside clean text fail closed on both chat faces", async () => {
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
    for (const content of [
      [{ type: "text", text: "ok" }, { type: "text", text: { text: "poison" } }],
      [{ type: "text", text: "ok" }, { type: "output_text", text: ["poison"] }],
      [{ type: "text", text: "ok" }, { type: "refusal", refusal: { text: "poison" } }],
      [{ type: "text", text: "ok" }, { type: "refusal", refusal: ["poison"] }],
    ]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        choices: [{ finish_reason: "stop", message: { role: "assistant", content } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/incomplete.*invalid_channel/);
    }
    for (const content of [
      [{ type: "text", text: "ok" }, { type: "text", text: "" }],
      [{ type: "text", text: "ok" }, { type: "refusal", refusal: "" }],
      [{ type: "text", text: "ok" }, { type: "text", text: 42 }],
    ]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        choices: [{ finish_reason: "stop", message: { role: "assistant", content } }],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      expect(await chatComplete(env, EXTERNAL, OPTS)).toBe("ok");
    }
    const workers = makeTestEnv();
    const streamOf = (content: unknown) => new Response(
      `data: ${JSON.stringify({ choices: [{ index: 0, finish_reason: "stop", delta: { role: "assistant", content } }] })}\n\ndata: [DONE]\n\n`,
    ).body;
    workers.AI.run = vi.fn().mockImplementation(async () => streamOf([{ type: "text", text: "ok" }, { type: "text", text: ["poison"] }])) as any;
    await expect(chatComplete(workers, DEFAULTS, OPTS)).rejects.toThrow(/incomplete.*invalid_channel/);
    workers.AI.run = vi.fn().mockImplementation(async () => streamOf([{ type: "text", text: "ok" }])) as any;
    expect(await chatComplete(workers, DEFAULTS, OPTS)).toBe("ok");
  });

  it("brain body72: non-object choice beside clean text fails closed on both chat faces", async () => {
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
    for (const choice of ["poison", 42, true, ["poison"]]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({
        response: "ok", choices: [choice],
      }), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/incomplete.*invalid_channel/);
    }
    const workers = makeTestEnv();
    const streamOf = (choice: unknown) => new Response(
      `data: ${JSON.stringify({ response: "ok", choices: [choice], finish_reason: "stop" })}\n\ndata: [DONE]\n\n`,
    ).body;
    for (const choice of ["poison", 42, true]) {
      workers.AI.run = vi.fn().mockImplementation(async () => streamOf(choice)) as any;
      await expect(chatComplete(workers, DEFAULTS, OPTS)).rejects.toThrow(/incomplete.*invalid_channel/);
    }
    for (const choice of [null, {}]) {
      workers.AI.run = vi.fn().mockImplementation(async () => streamOf(choice)) as any;
      expect(await chatComplete(workers, DEFAULTS, OPTS)).toBe("ok");
    }
  });

  it("body83: retries a transient 429 then returns the answer", async () => {
    let call = 0;
    const fn = vi.fn().mockImplementation(async () => {
      call++;
      if (call === 1) return new Response("slow down", { status: 429 });
      return new Response(JSON.stringify({ choices: [{ message: { role: "assistant", content: "ok" } }] }), { status: 200, headers: { "Content-Type": "application/json" } });
    });
    vi.stubGlobal("fetch", fn);
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
    await expect(chatComplete(env, EXTERNAL, OPTS)).resolves.toBe("ok");
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("body103: rejects a lone surrogate in the external answer, valid pair passes", async () => {
    stubChatFetch("ok\ud800x");
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key-123" });
    await expect(chatComplete(env, EXTERNAL, OPTS)).rejects.toThrow(/lone_surrogate/);
    stubChatFetch("ok\u{1F600}!");
    await expect(chatComplete(env, EXTERNAL, OPTS)).resolves.toBe("ok\u{1F600}!");
  });

  it("body85: Retry-After is honoured, capped, and garbage ignored", () => {
    expect(retryAfterMs("2")).toBe(2000);
    expect(retryAfterMs("3600")).toBe(MAX_RETRY_AFTER_MS);
    expect(retryAfterMs("0")).toBe(0);
    const now = Date.parse("2026-12-28T00:00:00Z");
    expect(retryAfterMs("Mon, 28 Dec 2026 00:00:03 GMT", now)).toBe(3000);
    expect(retryAfterMs("Mon, 28 Dec 2026 01:00:00 GMT", now)).toBe(MAX_RETRY_AFTER_MS);
    expect(retryAfterMs("Mon, 27 Dec 2026 23:59:00 GMT", now)).toBe(0);
    expect(retryAfterMs("soon")).toBeNull();
    expect(retryAfterMs("-5")).toBeNull();
    expect(retryAfterMs(null)).toBeNull();
  });

  it("body85: a 429 carrying Retry-After still retries to the answer", async () => {
    let call = 0;
    const fn = vi.fn().mockImplementation(async () => {
      call++;
      if (call === 1) return new Response("slow down", { status: 429, headers: { "Retry-After": "0" } });
      return new Response(JSON.stringify({ choices: [{ message: { role: "assistant", content: "ok" } }] }), { status: 200, headers: { "Content-Type": "application/json" } });
    });
    vi.stubGlobal("fetch", fn);
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
    await expect(chatComplete(env, EXTERNAL, OPTS)).resolves.toBe("ok");
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it("brain body106: refuses lone-surrogate message content before any call, whole astral text passes", async () => {
    const fetchMock = stubChatFetch("ok");
    const env = makeTestEnv(undefined, { CHAT_API_KEY: "test-key" });
    const bad = (content: string) => ({ ...OPTS, messages: [{ role: "user", content }] });
    await expect(chatComplete(env, EXTERNAL, bad("note \ud800 tail"))).rejects.toThrow(/lone surrogate/);
    await expect(chatComplete(env, EXTERNAL, bad("\udc00"))).rejects.toThrow(/lone surrogate/);
    // Workers face refuses the same way, before the binding is touched.
    await expect(chatComplete(env, DEFAULTS, bad("bad\ud800"))).rejects.toThrow(/lone surrogate/);
    expect(fetchMock).not.toHaveBeenCalled();
    // A whole astral character is not a lone surrogate: it sends.
    await expect(chatComplete(env, EXTERNAL, bad("emoji \u{1f600} ok"))).resolves.toBe("ok");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
