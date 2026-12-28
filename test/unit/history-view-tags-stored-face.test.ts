import { describe, it, expect } from "vitest";
import { parseHistoryViewTags } from "../../src/memory/history-view";
describe("brain190 history-view tags stored face", () => {
  it("clean astral tags retained", () => {
    expect(parseHistoryViewTags(JSON.stringify(["kind:episodic", "star:\u{1F600}"]))).toEqual(["kind:episodic", "star:\u{1F600}"]);
    expect(parseHistoryViewTags("[]")).toEqual([]);
  });
  it("planted shapes read absent, zero U+FFFD", () => {
    for (const raw of ["not json", "\"kind:episodic\"", JSON.stringify(["kind:episodic", 123]), JSON.stringify(["x".repeat(600)]), JSON.stringify(["bad\ud800"]), JSON.stringify(Array(1025).fill("t")), "x".repeat(300000)]) {
      const tags = parseHistoryViewTags(raw);
      expect(tags).toEqual([]); expect(JSON.stringify(tags)).not.toContain("\ufffd");
    }
  });
});
