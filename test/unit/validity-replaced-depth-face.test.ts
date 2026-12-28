import { describe, expect, it } from "vitest";
import { parseReplacedRows } from "../../src/memory/validity";

describe("brain219 validity replaced depth face", () => {
  it("clean producer shape stays, brackets and escaped quotes inside ids do not count", () => {
    expect(parseReplacedRows('[{"id":"a-1","from":0},{"id":"b-2","from":1735689600000}]'))
      .toEqual([{ id: "a-1", from: 0 }, { id: "b-2", from: 1735689600000 }]);
    // Brackets inside a JSON string are text, not nesting.
    expect(parseReplacedRows('[{"id":"a-[{[{[{[{","from":1}]'))
      .toEqual([{ id: "a-[{[{[{[{", from: 1 }]);
    // An escaped quote does not end the string, so following brackets
    // are still string text.
    expect(parseReplacedRows('[{"id":"a-\\"[[[[[[[[","from":2}]'))
      .toEqual([{ id: 'a-"[[[[[[[[', from: 2 }]);
    // Complete astral text in an id stays.
    expect(parseReplacedRows('[{"id":"a-\\ud83d\\ude00","from":1}]'))
      .toEqual([{ id: "a-\u{1f600}", from: 1 }]);
  });
  it("over-deep blobs read absent, never throw, within the char cap", () => {
    for (const layers of [9, 100, 5000]) {
      const bomb = "[".repeat(layers) + "]".repeat(layers);
      expect(bomb.length).toBeLessThanOrEqual(16384);
      expect(parseReplacedRows(bomb)).toBeNull();
    }
    // Object nesting is bounded the same way.
    const objectBomb = '{"a":'.repeat(100) + "1" + "}".repeat(100);
    expect(parseReplacedRows(objectBomb)).toBeNull();
    // A deep unknown field inside an otherwise producer-shaped row too.
    const nested = `[{"id":"a","from":1,"x":${"[".repeat(50)}${"]".repeat(50)}}]`;
    expect(parseReplacedRows(nested)).toBeNull();
  });
});
