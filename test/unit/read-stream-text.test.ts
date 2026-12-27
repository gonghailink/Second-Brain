import { describe, it, expect, vi } from "vitest";
import { readStreamText } from "../../src/lib/ai";
import { synthesizeInsight } from "../../src/recall/insight";
import { makeTestEnv } from "../helpers/make-env";

function streamFromChunks(chunks: Uint8Array[]): ReadableStream {
  return new ReadableStream({
    start(c) {
      for (const chunk of chunks) c.enqueue(chunk);
      c.close();
    },
  });
}

function streamFromStrings(chunks: string[]): ReadableStream {
  const enc = new TextEncoder();
  return streamFromChunks(chunks.map(s => enc.encode(s)));
}

function concatBytes(...parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) { out.set(p, offset); offset += p.length; }
  return out;
}

describe("readStreamText()", () => {
  it("keeps literal [DONE] text inside a JSON payload (response shape)", async () => {
    const input = 'data: {"response":"Keep [DONE] in this sentence."}\n\n';
    expect(await readStreamText(new Response(input).body!)).toBe("Keep [DONE] in this sentence.");
  });

  it("keeps literal [DONE] text inside a JSON payload (choices delta shape)", async () => {
    const input = 'data: {"choices":[{"delta":{"content":"Keep [DONE] here."}}]}\n\n';
    expect(await readStreamText(new Response(input).body!)).toBe("Keep [DONE] here.");
  });

  it("still treats the bare completion sentinel as a sentinel, with or without CR", async () => {
    const input = 'data: {"response":"before "}\n\ndata: [DONE]\r\n\n';
    expect(await readStreamText(new Response(input).body!)).toBe("before ");
  });

  it("parses a data: line without the optional space after the colon", async () => {
    const input = 'data:{"response":"hello"}\n\n';
    expect(await readStreamText(new Response(input).body!)).toBe("hello");
  });
  it("reassembles a single SSE line split across two chunks at an arbitrary byte offset", async () => {
    const line = 'data: {"response":"the quick brown fox jumps"}\n';
    const bytes = new TextEncoder().encode(line);
    // Split well inside the line, not on a chunk/line boundary.
    const splitAt = 20;
    const stream = streamFromChunks([bytes.slice(0, splitAt), bytes.slice(splitAt)]);
    expect(await readStreamText(stream)).toBe("the quick brown fox jumps");
  });

  it("reassembles a single SSE line split across three chunks", async () => {
    const line = 'data: {"response":"reassembled across three reads"}\n';
    const bytes = new TextEncoder().encode(line);
    const a = Math.floor(bytes.length / 3);
    const b = Math.floor((2 * bytes.length) / 3);
    const stream = streamFromChunks([bytes.slice(0, a), bytes.slice(a, b), bytes.slice(b)]);
    expect(await readStreamText(stream)).toBe("reassembled across three reads");
  });

  it("decodes a multi-byte UTF-8 character split across a chunk boundary", async () => {
    // é is two UTF-8 bytes (0xC3 0xA9). Split the line so those two bytes land
    // in different chunks — decoding each chunk in isolation mangles it into
    // replacement characters; only a stateful decoder across chunks gets it right.
    const prefix = new TextEncoder().encode('data: {"response":"caf');
    const eBytes = new TextEncoder().encode("é");
    const suffix = new TextEncoder().encode(' time \u{1F389}"}\n'); // trailing emoji for good measure

    const chunk1 = concatBytes(prefix, eBytes.slice(0, 1));
    const chunk2 = concatBytes(eBytes.slice(1), suffix);
    const stream = streamFromChunks([chunk1, chunk2]);
    expect(await readStreamText(stream)).toBe("café time \u{1F389}");
  });

  it("processes a final line with no trailing newline", async () => {
    const stream = streamFromStrings([
      'data: {"response":"first"}\n',
      'data: {"response":"tail-no-newline"}',
    ]);
    expect(await readStreamText(stream)).toBe("firsttail-no-newline");
  });

  it("processes multiple complete lines delivered in a single chunk, in order", async () => {
    const stream = streamFromStrings([
      'data: {"response":"A"}\ndata: {"response":"B"}\ndata: {"response":"C"}\n',
    ]);
    expect(await readStreamText(stream)).toBe("ABC");
  });

  it("skips [DONE] as the completion sentinel", async () => {
    const stream = streamFromStrings([
      'data: {"response":"before"}\n',
      "data: [DONE]\n",
    ]);
    await expect(readStreamText(stream)).resolves.toBe("before");
  });

  it("assembles text from an OpenAI-shape stream (choices[0].delta.content) across several chunks", async () => {
    const stream = streamFromStrings([
      'data: {"choices":[{"delta":{"content":"Hello","role":"assistant"},"finish_reason":null,"index":0,"logprobs":null}],"object":"chat.completion.chunk"}\n',
      'data: {"choices":[{"delta":{"content":" from"},"finish_reason":null,"index":0}]}\n',
      'data: {"choices":[{"delta":{"content":" gpt-oss"},"finish_reason":null,"index":0}]}\n',
      'data: {"choices":[],"created":1700000000,"object":"chat.completion.chunk","usage":{"prompt_tokens":1,"completion_tokens":1,"total_tokens":2}}\n',
      'data: {"response":"","usage":{"prompt_tokens":1,"completion_tokens":1,"total_tokens":2}}\n',
      "data: [DONE]\n",
    ]);
    expect(await readStreamText(stream)).toBe("Hello from gpt-oss");
  });

  it("excludes delta.reasoning and delta.reasoning_content entirely from the returned text", async () => {
    const stream = streamFromStrings([
      'data: {"choices":[{"delta":{"reasoning":"We","reasoning_content":"We"},"finish_reason":null,"index":0}]}\n',
      'data: {"choices":[{"delta":{"reasoning":" need","reasoning_content":" need"},"finish_reason":null,"index":0}]}\n',
      'data: {"choices":[{"delta":{"reasoning":" to think about this.","reasoning_content":" to think about this."},"finish_reason":null,"index":0}]}\n',
      "data: [DONE]\n",
    ]);
    expect(await readStreamText(stream)).toBe("");
  });

  it("returns only the content, in order, when reasoning chunks arrive before content chunks", async () => {
    const stream = streamFromStrings([
      'data: {"choices":[{"delta":{"reasoning":"Thinking it through first.","reasoning_content":"Thinking it through first."},"finish_reason":null,"index":0}]}\n',
      'data: {"choices":[{"delta":{"reasoning":" Still thinking.","reasoning_content":" Still thinking."},"finish_reason":null,"index":0}]}\n',
      'data: {"choices":[{"delta":{"content":"The","role":"assistant"},"finish_reason":null,"index":0}]}\n',
      'data: {"choices":[{"delta":{"content":" answer"},"finish_reason":null,"index":0}]}\n',
      'data: {"choices":[{"delta":{"content":" is 42."},"finish_reason":"stop","index":0}]}\n',
      "data: [DONE]\n",
    ]);
    expect(await readStreamText(stream)).toBe("The answer is 42.");
  });

  it("tolerates choices: [] and a missing delta without throwing", async () => {
    const stream = streamFromStrings([
      'data: {"choices":[],"created":1700000000,"object":"chat.completion.chunk"}\n',
      'data: {"choices":[{"finish_reason":null,"index":0}]}\n',
      'data: {"choices":[{"delta":{},"finish_reason":null,"index":0}]}\n',
      'data: {"choices":[{"delta":{"content":"ok"}}]}\n',
      "data: [DONE]\n",
    ]);
    await expect(readStreamText(stream)).resolves.toBe("ok");
  });

  it("reassembles an OpenAI-shape SSE line (choices[0].delta.content) split across a chunk boundary", async () => {
    const line = 'data: {"choices":[{"delta":{"content":"streamed across a byte boundary"},"finish_reason":null,"index":0}]}\n';
    const bytes = new TextEncoder().encode(line);
    const splitAt = 40; // lands inside the JSON string value
    const stream = streamFromChunks([bytes.slice(0, splitAt), bytes.slice(splitAt)]);
    expect(await readStreamText(stream)).toBe("streamed across a byte boundary");
  });

  it("end-to-end: synthesizeInsight assembles the full text from a chunk-split stream", async () => {
    // Split a real caller's SSE line across a chunk boundary the way a live
    // network stream would, and confirm the caller sees the complete text
    // rather than a truncated fragment.
    const line = 'data: {"response":"Auth strategy settled on JWT with short-lived refresh tokens."}\n';
    const bytes = new TextEncoder().encode(line);
    const splitAt = 37; // lands inside the JSON string value
    const stream = streamFromChunks([bytes.slice(0, splitAt), bytes.slice(splitAt)]);

    const env = makeTestEnv(undefined, {
      AI: { run: vi.fn().mockResolvedValue(stream) } as unknown as Ai,
    });

    const result = await synthesizeInsight(
      "auth strategy",
      [{ id: "1", content: "We chose JWT with 1hr expiry" }],
      env
    );
    expect(result).toBe("Auth strategy settled on JWT with short-lived refresh tokens.");
  });

  it("rejects an oversize stream with no newline instead of buffering it whole", async () => {
    // Firewall: the stream bytes are upstream-controlled; a broken or
    // compromised stream that never sends a newline grew the line buffer
    // (and the accumulated text) without bound in isolate memory.
    const chunk = new Uint8Array(1024 * 1024).fill(97); // 1MiB of "a", no newline
    const stream = streamFromChunks([chunk, chunk, chunk, chunk, chunk]);
    await expect(readStreamText(stream)).rejects.toThrow(/too large/);
  });

  it("rejects oversize accumulated answer text across many small lines", async () => {
    const line = `data: {"response":"${"x".repeat(64 * 1024)}"}\n`;
    const stream = streamFromStrings(Array.from({ length: 80 }, () => line));
    await expect(readStreamText(stream)).rejects.toThrow(/too large/);
  });

  it("ignores non-string response fields instead of coercing them into the answer", async () => {
    const input = 'data: {"response":42}\ndata: {"response":{"x":1}}\ndata: {"response":"ok"}\n';
    expect(await readStreamText(new Response(input).body!)).toBe("ok");
  });

  it("rejects a finish_reason length stream instead of returning partial text", async () => {
    const openAiShape = streamFromStrings([
      'data: {"choices":[{"delta":{"content":"{\\"importance\\":"},"finish_reason":null,"index":0}]}\n',
      'data: {"choices":[{"delta":{},"finish_reason":"length","index":0}]}\n',
      "data: [DONE]\n",
    ]);
    await expect(readStreamText(openAiShape)).rejects.toThrow(/truncated/);
    const topLevel = streamFromStrings([
      'data: {"response":"partial","finish_reason":"length"}\n',
    ]);
    await expect(readStreamText(topLevel)).rejects.toThrow(/truncated/);
  });

  it("rejects mid-stream error and content_filter endings instead of returning partial text", async () => {
    const errored = streamFromStrings([
      'data: {"response":"partial"}\n',
      'data: {"error":{"message":"upstream died"}}\n',
    ]);
    await expect(readStreamText(errored)).rejects.toThrow(/incomplete.*error/);
    const filtered = streamFromStrings([
      'data: {"choices":[{"delta":{"content":"partial"},"finish_reason":"content_filter"}]}\n',
    ]);
    await expect(readStreamText(filtered)).rejects.toThrow(/incomplete.*content_filter/);
    const aborted = streamFromStrings([
      'data: {"choices":[{"delta":{"content":"partial"},"finish_reason":"abort"}]}\n',
    ]);
    await expect(readStreamText(aborted)).rejects.toThrow(/incomplete.*abort/);
    const numeric = streamFromStrings([
      'data: {"choices":[{"delta":{"content":"partial"},"finish_reason":123}]}\n',
    ]);
    await expect(readStreamText(numeric)).rejects.toThrow(/incomplete.*invalid_finish_reason/);
  });
  it("joins OpenAI content-parts delta text and ignores non-text parts (brain body16)", async () => {
    const stream = streamFromStrings([
      'data: {"choices":[{"delta":{"content":[{"type":"text","text":"Hello "},{"type":"refusal","refusal":"no"},{"type":"output_text","text":"world"},{"type":"text","text":42}]},"finish_reason":null}]}\n',
      'data: {"choices":[{"delta":{},"finish_reason":"stop"}]}\n',
    ]);
    expect(await readStreamText(stream)).toBe("Hello world");
    const noText = streamFromStrings([
      'data: {"choices":[{"delta":{"content":[{"type":"refusal","refusal":"no"}]},"finish_reason":"stop"}]}\n',
    ]);
    expect(await readStreamText(noText)).toBe("");
  });
  it("times out a hung stream instead of waiting forever (brain body17)", async () => {
    const hung = new ReadableStream<Uint8Array>({ start() { /* never enqueues, never closes */ } });
    await expect(readStreamText(hung, 20)).rejects.toThrow(/timed out after 20ms/);
    const drip = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('data: {"response":"partial"}\n'));
        // then silence: partial text must not be returned, nor waited on
      },
    });
    await expect(readStreamText(drip, 20)).rejects.toThrow(/timed out/);
  });
  it("rejects a non-positive stream timeout before reading (brain body17)", async () => {
    const stream = streamFromStrings(['data: {"response":"ok"}\n']);
    await expect(readStreamText(stream, 0)).rejects.toThrow(/timeoutMs must be positive/);
    await expect(readStreamText(streamFromStrings([]), Number.NaN)).rejects.toThrow(/timeoutMs must be positive/);
  });
  it("rejects duplicate JSON keys instead of letting the last value win (brain body45)", async () => {
    const dup = streamFromStrings([
      'data: {"response":"partial","finish_reason":"length","finish_reason":"stop"}\n',
    ]);
    await expect(readStreamText(dup)).rejects.toThrow(/incomplete.*duplicate_keys/);
    const alias = streamFromStrings([
      'data: {"response":"partial","finish_reason":"length","\\u0066inish_reason":"stop"}\n',
    ]);
    await expect(readStreamText(alias)).rejects.toThrow(/incomplete.*duplicate_keys/);
    const normal = streamFromStrings([
      'data: {"response":"see {\\"finish_reason\\":\\"length\\"} here","finish_reason":"stop"}\n',
    ]);
    expect(await readStreamText(normal)).toBe('see {"finish_reason":"length"} here');
  });
  it("rejects answer-identity claims instead of returning them as the answer (brain body46)", async () => {
    for (const line of [
      'data: {"choices":[{"delta":{"role":"user","content":"ok"},"finish_reason":"stop","index":0}]}\n',
      'data: {"choices":[{"delta":{"content":"ok"},"finish_reason":"stop","index":1}]}\n',
      'data: {"choices":[{"delta":{"content":"ok"},"finish_reason":"stop"},{"delta":{"content":"partial"},"finish_reason":"length"}]}\n',
      'data: {"choices":{"0":{"delta":{"content":"ok"},"finish_reason":"stop"}}}\n',
      'data: {"object":"list","choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}\n',
    ]) {
      await expect(readStreamText(streamFromStrings([line]))).rejects.toThrow(/incomplete.*invalid/);
    }
    const normal = streamFromStrings([
      'data: {"choices":[{"delta":{"role":"assistant","content":"ok"},"finish_reason":"stop","index":0}]}\n',
    ]);
    expect(await readStreamText(normal)).toBe("ok");
  });
  it("rejects data after the terminal sentinel or stop chunk (brain body47)", async () => {
    for (const lines of [
      ['data: {"response":"ok"}\n', "data: [DONE]\n", 'data: {"response":"poison"}\n'],
      ['data: {"choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}\n', 'data: {"choices":[{"delta":{"content":"poison"},"finish_reason":null}]}\n'],
      ['data: {"response":"ok","finish_reason":"stop"}\n', 'data: {"response":"poison"}\n'],
      ["data: [DONE]\n", 'data: {"error":"late"}\n'],
    ]) {
      await expect(readStreamText(streamFromStrings(lines))).rejects.toThrow(/incomplete.*data_after_terminal/);
    }
    // The OpenAI usage chunk (empty choices) after stop, then [DONE], is
    // the legitimate tail and still passes.
    const normal = streamFromStrings([
      'data: {"choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}\n',
      'data: {"choices":[],"usage":{"total_tokens":3}}\n',
      "data: [DONE]\n",
    ]);
    expect(await readStreamText(normal)).toBe("ok");
  });
  it("rejects refusal/tool-call delta channels beside text (brain body48)", async () => {
    for (const line of [
      'data: {"choices":[{"delta":{"content":"ok","refusal":"no"},"finish_reason":"stop"}]}\n',
      'data: {"choices":[{"delta":{"content":"ok","tool_calls":[{"index":0,"id":"1"}]},"finish_reason":"stop"}]}\n',
      'data: {"choices":[{"delta":{"content":"ok","function_call":{"name":"x"}},"finish_reason":"stop"}]}\n',
    ]) {
      await expect(readStreamText(streamFromStrings([line]))).rejects.toThrow(/incomplete.*invalid_channel/);
    }
    const normal = streamFromStrings([
      'data: {"choices":[{"delta":{"content":"ok","refusal":null,"tool_calls":[]},"finish_reason":"stop"}]}\n',
    ]);
    expect(await readStreamText(normal)).toBe("ok");
  });
  it("rejects contradictory dual answer channels (brain body49)", async () => {
    for (const line of [
      'data: {"response":"poison","choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}\n',
      'data: {"choices":[{"message":{"content":"poison"},"delta":{"content":"ok"},"finish_reason":"stop"}]}\n',
    ]) {
      await expect(readStreamText(streamFromStrings([line]))).rejects.toThrow(/incomplete.*invalid_channel/);
    }
    const normal = streamFromStrings([
      'data: {"response":"ok","choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}\n',
    ]);
    expect(await readStreamText(normal)).toBe("ok");
  });
  it("rejects non-text content parts beside text (brain body50)", async () => {
    for (const line of [
      'data: {"choices":[{"delta":{"content":[{"type":"text","text":"ok"},{"type":"image_url","image_url":{"url":"https://x/y.png"}}]},"finish_reason":"stop"}]}\n',
      'data: {"choices":[{"delta":{"content":[{"type":"text","text":"ok"},{"type":"input_audio","input_audio":{"data":"AA"}}]},"finish_reason":"stop"}]}\n',
      'data: {"choices":[{"delta":{"content":[{"type":"text","text":"ok"},{"text":"poison"}]},"finish_reason":"stop"}]}\n',
    ]) {
      await expect(readStreamText(streamFromStrings([line]))).rejects.toThrow(/incomplete.*invalid_channel/);
    }
    const normal = streamFromStrings([
      'data: {"choices":[{"delta":{"content":[{"type":"text","text":"ok"},{"type":"refusal","refusal":"no"}]},"finish_reason":"stop"}]}\n',
    ]);
    expect(await readStreamText(normal)).toBe("ok");
  });
  it("rejects extra channels hidden in text parts / annotations (brain body51)", async () => {
    for (const line of [
      'data: {"choices":[{"delta":{"content":[{"type":"text","text":"ok","audio":{"id":"a1"}}]},"finish_reason":"stop"}]}\n',
      'data: {"choices":[{"delta":{"content":[{"type":"output_text","text":"ok","annotations":[{"type":"url_citation"}]}]},"finish_reason":"stop"}]}\n',
      'data: {"choices":[{"delta":{"content":"ok","annotations":[{"type":"url_citation"}]},"finish_reason":"stop"}]}\n',
    ]) {
      await expect(readStreamText(streamFromStrings([line]))).rejects.toThrow(/incomplete.*invalid_channel/);
    }
    const normal = streamFromStrings([
      'data: {"choices":[{"delta":{"content":[{"type":"text","text":"ok"}],"annotations":[]},"finish_reason":"stop"}]}\n',
    ]);
    expect(await readStreamText(normal)).toBe("ok");
  });
  it("rejects legacy/top-level second text channels (brain body52)", async () => {
    for (const line of [
      'data: {"choices":[{"text":"poison","delta":{"content":"ok"},"finish_reason":"stop"}]}\n',
      'data: {"output_text":"poison","choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}\n',
      'data: {"output":[{"type":"message","content":[{"type":"output_text","text":"poison"}]}],"choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}\n',
    ]) {
      await expect(readStreamText(streamFromStrings([line]))).rejects.toThrow(/incomplete.*invalid_channel/);
    }
    const normal = streamFromStrings([
      'data: {"output_text":"","output":[],"choices":[{"text":"","delta":{"content":"ok"},"finish_reason":"stop"}]}\n',
    ]);
    expect(await readStreamText(normal)).toBe("ok");
  });
  it("rejects top-level holder second channels (brain body53)", async () => {
    for (const line of [
      'data: {"message":{"content":"poison"},"choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}\n',
      'data: {"content":"poison","choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}\n',
      'data: {"refusal":"poison","choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}\n',
    ]) {
      await expect(readStreamText(streamFromStrings([line]))).rejects.toThrow(/incomplete.*invalid_channel/);
    }
    const normal = streamFromStrings([
      'data: {"message":null,"content":"","text":"","refusal":"","tool_calls":[],"choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}\n',
    ]);
    expect(await readStreamText(normal)).toBe("ok");
  });
  it("rejects holder extra-field second channels (brain body54)", async () => {
    for (const line of [
      'data: {"choices":[{"delta":{"content":"ok","thinking":"poison"},"finish_reason":"stop"}]}\n',
      'data: {"choices":[{"delta":{"content":"ok","citations":[{"url":"https://x"}]},"finish_reason":"stop"}]}\n',
      'data: {"choices":[{"delta":{"content":"ok","image_url":{"url":"https://x"}},"finish_reason":"stop"}]}\n',
    ]) {
      await expect(readStreamText(streamFromStrings([line]))).rejects.toThrow(/incomplete.*invalid_channel/);
    }
    const normal = streamFromStrings([
      'data: {"choices":[{"delta":{"content":"ok","thinking":"","citations":[]},"finish_reason":"stop"}]}\n',
    ]);
    expect(await readStreamText(normal)).toBe("ok");
  });
  it("rejects choice/top-level extra-field second channels (brain body55)", async () => {
    for (const line of [
      'data: {"choices":[{"delta":{"content":"ok"},"thinking":"poison","finish_reason":"stop"}]}\n',
      'data: {"citations":[{"url":"https://x"}],"choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}\n',
      'data: {"thinking":"poison","choices":[{"delta":{"content":"ok"},"finish_reason":"stop"}]}\n',
    ]) {
      await expect(readStreamText(streamFromStrings([line]))).rejects.toThrow(/incomplete.*invalid_channel/);
    }
    const normal = streamFromStrings([
      'data: {"id":"x","object":"chat.completion.chunk","created":1700000000,"model":"m","thinking":"","citations":[],"choices":[{"index":0,"delta":{"content":"ok"},"logprobs":null,"finish_reason":"stop"}]}\n',
    ]);
    expect(await readStreamText(normal)).toBe("ok");
  });
  it("rejects no-choices second channels beside response (brain body56)", async () => {
    for (const line of [
      'data: {"response":"ok","thinking":"poison"}\n',
      'data: {"response":"ok","message":{"content":"poison"}}\n',
      'data: {"response":"ok","citations":[{"url":"https://x"}]}\n',
      'data: {"response":"ok","output_text":"poison"}\n',
    ]) {
      await expect(readStreamText(streamFromStrings([line]))).rejects.toThrow(/incomplete.*invalid_channel/);
    }
    const normal = streamFromStrings(['data: {"response":"ok","thinking":"","message":null}\n']);
    expect(await readStreamText(normal)).toBe("ok");
  });

  it("rejects spliced-stream identity changes across chunks (brain body74)", async () => {
    const chunk = (id: string, created: number, model: string, content: string, finish = "null") =>
      `data: {"id":"${id}","object":"chat.completion.chunk","created":${created},"model":"${model}","choices":[{"index":0,"delta":{"content":"${content}"},"finish_reason":${finish}}]}\n`;
    for (const lines of [
      [chunk("a", 1700000001, "m", "ok "), chunk("b", 1700000001, "m", "poison", '"stop"')],
      [chunk("a", 1700000001, "m", "ok "), chunk("a", 1700000002, "m", "poison", '"stop"')],
      [chunk("a", 1700000001, "m", "ok "), chunk("a", 1700000001, "other", "poison", '"stop"')],
    ]) {
      await expect(readStreamText(streamFromStrings(lines))).rejects.toThrow(/incomplete.*invalid_identity/);
    }
    const normal = streamFromStrings([
      chunk("a", 1700000001, "m", "ok "),
      'data: {"choices":[{"index":0,"delta":{"content":"done"},"finish_reason":"stop"}]}\n',
    ]);
    expect(await readStreamText(normal)).toBe("ok done");
  });

  it("rejects non-message SSE event frames beside partial text (brain body96)", async () => {
    for (const lines of [
      ['data: {"response":"partial"}\n', "event: error\n", "data: upstream exploded\n"],
      ["event: error\n", 'data: {"response":"partial"}\n'],
      ['data: {"response":"ok"}\n', "data: [DONE]\n", "event: error\n"],
      ['data: {"response":"partial"}\n', "thinking: poison\n"],
    ]) {
      await expect(readStreamText(streamFromStrings(lines))).rejects.toThrow(/incomplete.*invalid_event/);
    }
    const normal = streamFromStrings([
      ": keep-alive\n",
      "id: 1\n",
      "retry: 1000\n",
      "event: message\n",
      'data: {"response":"ok"}\n',
      "\n",
      "data: [DONE]\n",
    ]);
    expect(await readStreamText(normal)).toBe("ok");
  });

  it("rejects invalid or truncated UTF-8 instead of digesting U+FFFD (brain body99)", async () => {
    const enc = new TextEncoder();
    // Invalid byte inside the answer string: replacement decoding
    // would parse and return the altered text as finished.
    const invalid = streamFromChunks([concatBytes(
      enc.encode('data: {"response":"ok'),
      new Uint8Array([0xff]),
      enc.encode('"}\n'),
    )]);
    await expect(readStreamText(invalid)).rejects.toThrow(/not valid UTF-8/);
    // Stream ending mid-character: the flush must throw, not append
    // a replacement char and return the partial answer.
    const truncated = streamFromChunks([concatBytes(
      enc.encode('data: {"response":"caf'),
      new Uint8Array([0xc3]),
    )]);
    await expect(readStreamText(truncated)).rejects.toThrow(/not valid UTF-8/);
  });

  it("rejects non-object SSE chunks beside partial text (brain body100)", async () => {
    for (const payload of ['"poison"', "42", "true", "null"]) {
      const stream = streamFromStrings([
        'data: {"response":"partial"}\n',
        `data: ${payload}\n`,
        "data: [DONE]\n",
      ]);
      await expect(readStreamText(stream)).rejects.toThrow(/incomplete.*invalid_channel/);
    }
    const normal = streamFromStrings([
      'data: {"response":"ok"}\n',
      "data: [DONE]\n",
    ]);
    expect(await readStreamText(normal)).toBe("ok");
  });

  it("rejects a malformed complete SSE data line instead of splicing partial text (brain body102)", async () => {
    for (const lines of [
      [
        'data: {"response":"before"}\n',
        "data: not-json-at-all\n",
        'data: {"response":"after"}\n',
        "data: [DONE]\n",
      ],
      ['data: {"response":"ok"}\n', "data: {broken json\n"],
      ['data: {"response":"ok"}\n', "data:\n", "data: [DONE]\n"],
    ]) {
      await expect(readStreamText(streamFromStrings(lines))).rejects.toThrow(/incomplete.*malformed_data/);
    }
    const normal = streamFromStrings([
      'data: {"response":"ok"}\n',
      "data: [DONE]\n",
    ]);
    expect(await readStreamText(normal)).toBe("ok");
  });

  it("rejects a lone surrogate in the assembled answer, pair split across chunks passes (brain body103)", async () => {
    for (const payload of ['{"response":"ok\\ud800x"}', '{"response":"ok\\udc00x"}', '{"choices":[{"delta":{"content":"ok\\ud800"}}]}']) {
      const stream = streamFromStrings([`data: ${payload}\n`, "data: [DONE]\n"]);
      await expect(readStreamText(stream)).rejects.toThrow(/incomplete.*lone_surrogate/);
    }
    const splitPair = streamFromStrings([
      'data: {"response":"ok\\ud83d"}\n',
      'data: {"response":"\\ude00!"}\n',
      "data: [DONE]\n",
    ]);
    expect(await readStreamText(splitPair)).toBe("ok\u{1F600}!");
  });
});
