import { describe, expect, it } from "vitest";
import { parseGoneEventPayload, parseMirrorRowSource } from "../../src/memory/undo";

describe("brain197 undo gone/mirror stored face", () => {
  it("clean producer shapes pass through, astral text intact", () => {
    expect(parseGoneEventPayload(JSON.stringify({ reason: "permanent", channel: "mcp" })))
      .toEqual({ reason: "permanent" });
    expect(parseGoneEventPayload(JSON.stringify({ reason: "mirror", trash: false })))
      .toEqual({ reason: "mirror", trash: false });
    expect(parseGoneEventPayload(JSON.stringify({ trash: true }))).toEqual({ trash: true });
    expect(parseMirrorRowSource(JSON.stringify({ id: "e1", source: "notion-🌟", content: "x" })))
      .toBe("notion-🌟");
  });

  it("null/corrupt/oversized/non-object payloads read absent, never throw", () => {
    for (const raw of ["null", "{bad", '"str"', "[1]", "42", "true", "", null, undefined]) {
      expect(parseGoneEventPayload(raw as never)).toEqual({});
    }
    expect(parseGoneEventPayload(JSON.stringify({ reason: "permanent", pad: "x".repeat(65536) })))
      .toEqual({});
    // Dirty fields drop individually; a clean sibling still reads.
    expect(parseGoneEventPayload(JSON.stringify({ reason: "bad\ud800", trash: false })))
      .toEqual({ trash: false });
    expect(parseGoneEventPayload(JSON.stringify({ reason: 42, trash: "false" }))).toEqual({});
    expect(parseGoneEventPayload(JSON.stringify({ reason: "x".repeat(129), trash: false })))
      .toEqual({ trash: false });
  });

  it("mirror source must be a bounded clean string, anything else reads absent", () => {
    for (const raw of [
      "{bad", '"str"', "[1]", "null", null, undefined,
      JSON.stringify({ source: { name: "notion" } }),
      JSON.stringify({ source: 42 }),
      JSON.stringify({ source: "" }),
      JSON.stringify({ source: "bad\ud800" }),
      JSON.stringify({ source: "bad�" }),
      JSON.stringify({ source: "x".repeat(513) }),
      JSON.stringify({ content: "no source" }),
    ]) {
      expect(parseMirrorRowSource(raw as never)).toBeUndefined();
    }
    expect(parseMirrorRowSource(JSON.stringify({ source: "notion", pad: "x".repeat(2 * 1024 * 1024) })))
      .toBeUndefined();
    const out = parseMirrorRowSource(JSON.stringify({ source: "notion-🌟" }));
    expect(out).toBe("notion-🌟");
    expect(out).not.toContain("�");
  });
});
