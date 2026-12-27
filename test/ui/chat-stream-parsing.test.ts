/**
 * The dashboard's /chat reader (public/js/recall.js) independently parses
 * Workers AI's SSE stream, because POST /chat (src/routes/recall.ts)
 * streams the raw response straight to the browser instead of going
 * through src/lib/ai.ts's readStreamText. Same two answer shapes, same
 * chunk-boundary hazard, kept in sync by hand — this is the browser-side
 * counterpart to test/unit/read-stream-text.test.ts.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import vm from "node:vm";
import { describe, it, expect, vi } from "vitest";

const ROOT = resolve(import.meta.dirname, "../..");

function load(): any {
  const ctx: any = { console };
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  vm.runInContext(readFileSync(resolve(ROOT, "public/js/recall.js"), "utf8"), ctx);
  return ctx;
}

describe("extractChatChunkText()", () => {
  it("reads the Llama-shape d.response field", () => {
    const ctx = load();
    expect(ctx.extractChatChunkText({ response: "hi" })).toBe("hi");
  });

  it("reads the OpenAI-shape choices[0].delta.content field", () => {
    const ctx = load();
    expect(ctx.extractChatChunkText({ choices: [{ delta: { content: "hi" } }] })).toBe("hi");
  });

  it("never returns delta.reasoning or delta.reasoning_content", () => {
    const ctx = load();
    const d = { choices: [{ delta: { reasoning: "think", reasoning_content: "think" } }] };
    expect(ctx.extractChatChunkText(d)).toBe("");
  });

  it("tolerates choices: [], a missing delta, and a missing content without throwing", () => {
    const ctx = load();
    expect(() => ctx.extractChatChunkText({ choices: [] })).not.toThrow();
    expect(ctx.extractChatChunkText({ choices: [] })).toBe("");
    expect(ctx.extractChatChunkText({ choices: [{}] })).toBe("");
    expect(ctx.extractChatChunkText({ choices: [{ delta: {} }] })).toBe("");
    expect(ctx.extractChatChunkText({})).toBe("");
    expect(ctx.extractChatChunkText(null)).toBe("");
  });
});

describe("consumeChatSseLine()", () => {
  it("calls onText with the extracted content for a data line", () => {
    const ctx = load();
    let out = "";
    ctx.consumeChatSseLine('data: {"response":"hello"}', (t: string) => (out += t));
    expect(out).toBe("hello");
  });

  it("ignores [DONE] and SSE framing lines", () => {
    const ctx = load();
    const onText = vi.fn();
    ctx.consumeChatSseLine("data: [DONE]", onText);
    ctx.consumeChatSseLine(": comment", onText);
    ctx.consumeChatSseLine("", onText);
    ctx.consumeChatSseLine("id: 1", onText);
    ctx.consumeChatSseLine("retry: 1000", onText);
    ctx.consumeChatSseLine("event: message", onText);
    expect(onText).not.toHaveBeenCalled();
  });

  it("throws on malformed, non-object and non-message event frames (brain body96/100/102 mirror)", () => {
    const ctx = load();
    expect(() => ctx.consumeChatSseLine("data: not-json", () => {})).toThrow(/malformed SSE/);
    expect(() => ctx.consumeChatSseLine('data: "poison"', () => {})).toThrow(/malformed SSE/);
    expect(() => ctx.consumeChatSseLine("event: error", () => {})).toThrow(/invalid SSE/);
    expect(() => ctx.consumeChatSseLine("thinking: poison", () => {})).toThrow(/invalid SSE/);
  });

  it("detects a lone surrogate in assembled text, split pair passes (brain body103 mirror)", () => {
    const ctx = load();
    expect(ctx.hasLoneSurrogate("ok\ud800x")).toBe(true);
    expect(ctx.hasLoneSurrogate("ok\udc00x")).toBe(true);
    expect(ctx.hasLoneSurrogate("ok\u{1F600}!")).toBe(false);
    expect(ctx.hasLoneSurrogate("ok")).toBe(false);
  });

  it("keeps literal [DONE] text inside a JSON payload (response shape)", () => {
    const ctx = load();
    let out = "";
    ctx.consumeChatSseLine('data: {"response":"Keep [DONE] in this sentence."}', (t: string) => (out += t));
    expect(out).toBe("Keep [DONE] in this sentence.");
  });

  it("keeps literal [DONE] text inside a JSON payload (choices delta shape)", () => {
    const ctx = load();
    let out = "";
    ctx.consumeChatSseLine('data: {"choices":[{"delta":{"content":"Keep [DONE] here."}}]}', (t: string) => (out += t));
    expect(out).toBe("Keep [DONE] here.");
  });

  it("still treats the bare completion sentinel as a sentinel, with or without CR", () => {
    const ctx = load();
    let out = "";
    ctx.feedChatStream("", 'data: {"response":"before "}\n\ndata: [DONE]\r\n\n', (t: string) => (out += t));
    expect(out).toBe("before ");
  });

  it("throws on incomplete/error terminal chunks beside partial text (brain body107 mirror)", () => {
    const ctx = load();
    const lines = [
      'data: {"choices":[{"delta":{"content":"part"},"finish_reason":"length"}]}',
      'data: {"response":"part","finish_reason":"abort"}',
      'data: {"response":"part","finish_reason":42}',
      'data: {"response":"part","error":{"message":"boom"}}',
      'data: {"response":"part","error":"boom"}',
    ];
    for (const line of lines) {
      expect(() => ctx.consumeChatSseLine(line, () => {}, { done: false, stopped: false })).toThrow(/incomplete|error/);
    }
    // Empty error placeholders and a stop chunk carrying final text pass.
    let out = "";
    const state = { done: false, stopped: false };
    ctx.consumeChatSseLine('data: {"response":"ok","error":null}', (t: string) => (out += t), state);
    ctx.consumeChatSseLine('data: {"choices":[{"delta":{"content":"!"},"finish_reason":"stop"}]}', (t: string) => (out += t), state);
    expect(out).toBe("ok!");
    expect(state.stopped).toBe(true);
  });

  it("refuses payload after [DONE] and text after stop, empty tail passes (brain body107 mirror)", () => {
    const ctx = load();
    let out = "";
    const onText = (t: string) => (out += t);
    const state = { done: false, stopped: false };
    ctx.feedChatStream("", 'data: {"response":"hi"}\ndata: [DONE]\n', onText, state);
    expect(() => ctx.consumeChatSseLine('data: {"response":"poison"}', onText, state)).toThrow(/after terminal/);
    expect(out).toBe("hi");

    const stopped = { done: false, stopped: false };
    ctx.feedChatStream("", 'data: {"choices":[{"delta":{"content":"hi"},"finish_reason":"stop"}]}\n', onText, stopped);
    // Empty usage tail after stop passes; more answer text does not.
    ctx.consumeChatSseLine('data: {"choices":[],"usage":{"total_tokens":3}}', onText, stopped);
    expect(() => ctx.consumeChatSseLine('data: {"response":"poison"}', onText, stopped)).toThrow(/after terminal/);
    expect(out).toBe("hihi");
  });

  it("caps total stream bytes at 4MiB like readStreamText (brain body108 mirror)", () => {
    const ctx = load();
    const cap = 4 * 1024 * 1024;
    // Exactly at the cap passes; one more byte throws before buffering.
    const state: any = { done: false, stopped: false, bytes: cap - 8 };
    ctx.feedChatStream("", 'data: {"response":"hi"}\n'.slice(0, 8), () => {}, state);
    expect(state.bytes).toBe(cap);
    expect(() => ctx.feedChatStream("", "x", () => {}, state)).toThrow(/too large/);
    // Multi-byte text counts bytes, not UTF-16 code units: 3-byte CJK
    // chars and a 4-byte astral char push a near-cap stream over.
    const near: any = { done: false, stopped: false, bytes: cap - 6 };
    expect(() => ctx.feedChatStream("", "中文😀", () => {}, near)).toThrow(/too large/);
    expect(near.bytes).toBe(cap + 4);
  });

  it("parses a data: line without the optional space after the colon", () => {
    const ctx = load();
    let out = "";
    ctx.consumeChatSseLine('data:{"response":"hello"}', (t: string) => (out += t));
    expect(out).toBe("hello");
  });
});

describe("feedChatStream() — assembling the /chat answer", () => {
  it("assembles an OpenAI-shape answer delivered across several complete lines", () => {
    const ctx = load();
    let fullText = "";
    const onText = (t: string) => (fullText += t);
    let buffer = "";
    buffer = ctx.feedChatStream(buffer, 'data: {"choices":[{"delta":{"content":"Hello","role":"assistant"}}]}\n', onText);
    buffer = ctx.feedChatStream(buffer, 'data: {"choices":[{"delta":{"content":" from"}}]}\n', onText);
    buffer = ctx.feedChatStream(buffer, 'data: {"choices":[{"delta":{"content":" gpt-oss"}}]}\ndata: [DONE]\n', onText);
    expect(fullText).toBe("Hello from gpt-oss");
  });

  it("still handles the Llama d.response shape unchanged", () => {
    const ctx = load();
    let fullText = "";
    ctx.feedChatStream("", 'data: {"response":"the quick brown fox"}\n', (t: string) => (fullText += t));
    expect(fullText).toBe("the quick brown fox");
  });

  it("excludes reasoning fields from the assembled answer, even when they arrive first", () => {
    const ctx = load();
    let fullText = "";
    const onText = (t: string) => (fullText += t);
    let buffer = ctx.feedChatStream("", 'data: {"choices":[{"delta":{"reasoning":"We","reasoning_content":"We"}}]}\n', onText);
    buffer = ctx.feedChatStream(buffer, 'data: {"choices":[{"delta":{"reasoning":" need to think.","reasoning_content":" need to think."}}]}\n', onText);
    ctx.feedChatStream(buffer, 'data: {"choices":[{"delta":{"content":"42"}}]}\n', onText);
    expect(fullText).toBe("42");
  });

  it("reassembles an SSE line split across a network chunk boundary", () => {
    const ctx = load();
    let fullText = "";
    const onText = (t: string) => (fullText += t);
    const line = 'data: {"choices":[{"delta":{"content":"streamed across a boundary"}}]}\n';
    const splitAt = 40; // lands inside the JSON string value, not on a line boundary
    let buffer = ctx.feedChatStream("", line.slice(0, splitAt), onText);
    // Nothing should render yet — the line isn't complete, so it must stay buffered.
    expect(fullText).toBe("");
    ctx.feedChatStream(buffer, line.slice(splitAt), onText);
    expect(fullText).toBe("streamed across a boundary");
  });

  it("holds back a final line with no trailing newline until the caller flushes it", () => {
    const ctx = load();
    let fullText = "";
    const onText = (t: string) => (fullText += t);
    const buffer = ctx.feedChatStream("", 'data: {"response":"tail-no-newline"}', onText);
    expect(fullText).toBe("");
    ctx.consumeChatSseLine(buffer, onText); // what sendRecall does once the reader is done
    expect(fullText).toBe("tail-no-newline");
  });
});
