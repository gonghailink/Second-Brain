import { describe, it, expect } from "vitest";
import { chunkText, sliceWholeChars } from "../../src/text/chunk";

describe("chunkText", () => {
  it("returns a single chunk for short text", () => {
    const text = "Short note";
    expect(chunkText(text)).toEqual([text]);
  });

  it("splits text exceeding maxChars into multiple chunks", () => {
    const text = "a".repeat(1700);
    const chunks = chunkText(text);
    expect(chunks.length).toBeGreaterThan(1);
    chunks.forEach(c => expect(c.length).toBeLessThanOrEqual(1600));
  });

  it("filters out empty chunks", () => {
    const text = "x".repeat(3200);
    const chunks = chunkText(text);
    chunks.forEach(c => expect(c.length).toBeGreaterThan(0));
  });

  it("prefers breaking at sentence boundaries", () => {
    const sentence = "This is a sentence. ";
    const text = sentence.repeat(100);
    const [first] = chunkText(text, 1600, 200);
    expect(first.endsWith(".")).toBe(true);
  });

  it("chunk content covers the full input text", () => {
    const text = "word ".repeat(400);
    const chunks = chunkText(text);
    const combined = chunks.join(" ");
    expect(combined).toContain("word");
    expect(chunks.length).toBeGreaterThan(1);
  });

  it("returns a single chunk for text exactly at the default maxChars boundary", () => {
    const text = "a".repeat(1600);
    const chunks = chunkText(text);
    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toBe(text);
  });

  it("splits into multiple chunks for text one char over the boundary", () => {
    const text = "a".repeat(1601);
    const chunks = chunkText(text);
    expect(chunks.length).toBeGreaterThan(1);
    chunks.forEach(c => expect(c.length).toBeLessThanOrEqual(1600));
  });

  it("respects a custom maxChars parameter", () => {
    const text = "x".repeat(300);
    const chunks = chunkText(text, 100, 10);
    chunks.forEach(c => expect(c.length).toBeLessThanOrEqual(100));
    expect(chunks.length).toBeGreaterThan(1);
  });

  it("brain body104: never splits a surrogate pair at the end or overlap boundary", () => {
    const lone = (s: string) => {
      for (let i = 0; i < s.length; i++) {
        const c = s.charCodeAt(i);
        if (c >= 0xd800 && c <= 0xdbff) {
          const n = s.charCodeAt(i + 1);
          if (!(n >= 0xdc00 && n <= 0xdfff)) return true;
          i++;
        } else if (c >= 0xdc00 && c <= 0xdfff) return true;
      }
      return false;
    };
    // Astral char straddling the 1600-char end boundary.
    const endStraddle = "a".repeat(1599) + "\u{1F600}" + "b".repeat(500);
    const endChunks = chunkText(endStraddle);
    expect(endChunks.length).toBeGreaterThan(1);
    endChunks.forEach(c => {
      expect(lone(c)).toBe(false);
      expect(c.length).toBeLessThanOrEqual(1600);
    });
    expect(endChunks.some(c => c.includes("\u{1F600}"))).toBe(true);
    // Astral char straddling the overlap start (1600 - 200 = 1400).
    const startStraddle = "a".repeat(1399) + "\u{1F600}" + "b".repeat(1000);
    const startChunks = chunkText(startStraddle);
    expect(startChunks.length).toBeGreaterThan(1);
    startChunks.forEach(c => {
      expect(lone(c)).toBe(false);
      expect(c.length).toBeLessThanOrEqual(1600);
    });
    expect(startChunks[0]).toContain("\u{1F600}");
    // Zero overlap: the pair moves whole into the next chunk.
    const zeroChunks = chunkText("a".repeat(79) + "\u{1F600}" + "b".repeat(50), 80, 0);
    zeroChunks.forEach(c => expect(lone(c)).toBe(false));
    expect(zeroChunks.some(c => c.includes("\u{1F600}"))).toBe(true);
  });

  it("brain body109: sliceWholeChars never splits a surrogate pair at the budget cut", () => {
    // Digest budget 400 / classify budget 500: astral char straddling
    // the cut is dropped whole, never left as a lone high surrogate
    // (which body106 would refuse, killing the whole call).
    const digestCut = sliceWholeChars("a".repeat(399) + "\u{1F600}" + "b".repeat(50), 400);
    expect(digestCut).toBe("a".repeat(399));
    const classifyCut = sliceWholeChars("a".repeat(499) + "\u{1F600}" + "b".repeat(50), 500);
    expect(classifyCut).toBe("a".repeat(499));
    // Pair wholly inside the budget is kept intact.
    const inside = sliceWholeChars("a".repeat(398) + "\u{1F600}" + "b".repeat(50), 400);
    expect(inside).toBe("a".repeat(398) + "\u{1F600}");
    // Short text and plain cuts pass through unchanged.
    expect(sliceWholeChars("short \u{1F600}", 400)).toBe("short \u{1F600}");
    expect(sliceWholeChars("a".repeat(500), 400)).toBe("a".repeat(400));
  });

  it("brain body111: 800-char excerpt budget cut never splits a pair", () => {
    // Insight reason / when pass excerpt budget 800.
    const cut = sliceWholeChars("a".repeat(799) + "\u{1F600}" + "b".repeat(50), 800);
    expect(cut).toBe("a".repeat(799));
    const inside = sliceWholeChars("a".repeat(798) + "\u{1F600}" + "b".repeat(50), 800);
    expect(inside).toBe("a".repeat(798) + "\u{1F600}");
  });

  it("stops once a chunk reaches the end of the text", () => {
    // 2900 chars: [0, 1600) then [1400, 2900) reaches the end. Stepping back by
    // the overlap after that must not add [2800, 2900), which the second chunk
    // already holds in full.
    const text = "a".repeat(2900);
    const chunks = chunkText(text, 1600, 200);
    expect(chunks.map(c => c.length)).toEqual([1600, 1500]);
  });

  it("produces non-overlapping chunks when overlapChars is 0", () => {
    const text = "ab".repeat(100); // 200 chars, no sentence breaks
    const chunks = chunkText(text, 80, 0);
    // With zero overlap each chunk should start exactly where the previous ended
    let pos = 0;
    for (const chunk of chunks) {
      expect(text.indexOf(chunk, pos)).toBe(pos);
      pos += chunk.length;
    }
  });
});
