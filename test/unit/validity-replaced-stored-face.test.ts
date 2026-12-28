import { describe, expect, it } from "vitest";
import { parseReplacedRows } from "../../src/memory/validity";

describe("brain193 validity replaced stored face", () => {
  it("keeps clean producer shape, null and empty read no replaced rows", () => {
    expect(parseReplacedRows(null)).toEqual([]);
    expect(parseReplacedRows(undefined)).toEqual([]);
    expect(parseReplacedRows("[]")).toEqual([]);
    expect(parseReplacedRows('[{"id":"a-1","from":0},{"id":"b-2","from":1735689600000}]'))
      .toEqual([{ id: "a-1", from: 0 }, { id: "b-2", from: 1735689600000 }]);
  });
  it("corrupt, oversized and over-limit blobs read absent, never throw", () => {
    expect(parseReplacedRows("not json")).toBeNull();
    expect(parseReplacedRows('[{"id":"a","from":1}')).toBeNull();
    expect(parseReplacedRows("x".repeat(16385))).toBeNull();
    expect(parseReplacedRows('{"id":"a","from":1}')).toBeNull();
    expect(parseReplacedRows(42)).toBeNull();
    const eleven = JSON.stringify(Array.from({ length: 11 }, (_, i) => ({ id: `r${i}`, from: i })));
    expect(parseReplacedRows(eleven)).toBeNull();
  });
  it("dirty rows never impersonate a replaced row", () => {
    for (const raw of [
      '[{"id":7,"from":1}]',
      '[{"id":"","from":1}]',
      '[{"id":"a","from":-1}]',
      '[{"id":"a","from":1.5}]',
      '[{"id":"a","from":"1"}]',
      '[{"id":"a","from":9007199254740993}]',
      '[{"id":"a"}]',
      '[{"from":1}]',
      '[{"id":"a","from":1,"extra":true}]',
      '[{"id":"a","from":1},{"id":"a","from":2}]',
      '[{"id":"a\\ud800","from":1}]',
      '[{"id":"a\\ufffd","from":1}]',
      "[null]",
      '[["a",1]]',
    ]) {
      expect(parseReplacedRows(raw)).toBeNull();
    }
    // Complete astral text in an id stays.
    expect(parseReplacedRows('[{"id":"a-\\ud83d\\ude00","from":1}]'))
      .toEqual([{ id: "a-\u{1f600}", from: 1 }]);
  });
});
