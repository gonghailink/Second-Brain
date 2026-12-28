import { describe, expect, it } from "vitest";
import { parseStoredEventPayload } from "../../src/memory/history";

describe("brain185 history event payload stored face", () => {
  it("clean producer shape + astral plane kept", () => {
    const raw = JSON.stringify({ fromWorkspaceId: "ws-1", note: "moved \u{1F600}", n: 3, ok: true, list: ["a"] });
    expect(parseStoredEventPayload(raw)).toEqual({ fromWorkspaceId: "ws-1", note: "moved \u{1F600}", n: 3, ok: true, list: ["a"] });
    expect(parseStoredEventPayload("")).toEqual({});
    expect(parseStoredEventPayload(null)).toEqual({});
  });
  it("planted shapes read absent, zero U+FFFD echo", () => {
    const big = JSON.stringify({ x: "a".repeat(70000) });
    for (const raw of [big, '"ws-1"', '["ws-1"]', "{bad", '{"x":1e999}', '{"x":"\\ud800"}', '{"x":"\\ufffd"}', '{"x":"a\\u0001b"}']) {
      const out = parseStoredEventPayload(raw);
      expect(out).toEqual({});
      expect(JSON.stringify(out)).not.toContain("\uFFFD");
    }
  });
});
