import { describe, expect, it } from "vitest";
import { parseCursor } from "../../src/insight/candidates";
import { parseWhenCursor } from "../../src/when/pass";

const NOW = Date.now();
const nest = (n: number) => "[".repeat(n) + "1" + "]".repeat(n);

describe("brain217 cursor depth face", () => {
  it("flat cursors and brackets inside id strings survive whole", () => {
    expect(parseCursor(JSON.stringify({ createdAt: NOW, id: "e[1]{x}" })))
      .toEqual({ createdAt: NOW, id: "e[1]{x}" });
    expect(parseCursor(JSON.stringify({ createdAt: NOW, id: 'e"[[[' })))
      .toEqual({ createdAt: NOW, id: 'e"[[[' });
    expect(parseWhenCursor(JSON.stringify({ createdAt: NOW, id: "e]1}", failedId: "e2", failCount: 1 })))
      .toEqual({ createdAt: NOW, id: "e]1}", failedId: "e2", failCount: 1 });
  });

  it("at-cap depth 8 passes, depth 9 and a depth bomb restart from top", () => {
    // Root object (1) + 7 nested arrays = depth 8, at cap.
    expect(parseCursor(`{"createdAt":${NOW},"id":"e1","x":${nest(7)}}`))
      .toEqual({ createdAt: NOW, id: "e1" });
    expect(parseWhenCursor(`{"createdAt":${NOW},"id":"e1","x":${nest(7)}}`))
      .toEqual({ createdAt: NOW, id: "e1" });
    // Depth 9 and ~1500-deep bombs (inside the 4096-char cap) read absent.
    for (const raw of [
      `{"createdAt":${NOW},"id":"e1","x":${nest(8)}}`,
      `{"createdAt":${NOW},"id":"e1","x":${nest(1500)}}`,
    ]) {
      expect(parseCursor(raw)).toBeNull();
      expect(parseWhenCursor(raw)).toBeNull();
    }
  });
});
