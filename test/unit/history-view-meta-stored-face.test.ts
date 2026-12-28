import { describe, it, expect } from "vitest";
import { parseHistoryViewObject } from "../../src/memory/history-view";

describe("brain201 history-view meta/state stored face", () => {
  it("clean producer shape retained, astral client kept", () => {
    const raw = JSON.stringify({
      cause: "supersede", by: "entry-1", client: "cli-\u{1F600}",
      hold: { reasons: ["held:review"] }, release: { at: 1 }, valid_until: 1798438400000,
      nonce: "not-echoed",
    });
    expect(parseHistoryViewObject(raw)).toEqual({
      cause: "supersede", by: "entry-1", client: "cli-\u{1F600}",
      hold: { reasons: ["held:review"] }, release: true, valid_until: 1798438400000,
    });
    expect(parseHistoryViewObject(JSON.stringify({ valid_until: null }))).toEqual({ valid_until: null });
    expect(parseHistoryViewObject("{}")).toEqual({});
  });

  it("oversized/corrupt/non-object columns read absent", () => {
    for (const raw of ["not json", "\"x\"", "[1]", "null", "x".repeat(70 * 1024),
      JSON.stringify({ cause: "x".repeat(70 * 1024) })]) {
      expect(parseHistoryViewObject(raw)).toEqual({});
    }
  });

  it("dirty fields dropped individually, zero U+FFFD, no Infinity impersonation", () => {
    const raw = '{"cause":"bad\\ud800","by":123,"client":"a\\ufffdb",'
      + '"hold":{"reasons":["ok-reason","bad\\udfff",42]},"valid_until":1e999}';
    const out = parseHistoryViewObject(raw);
    expect(out).toEqual({ hold: { reasons: ["ok-reason"] } });
    expect(JSON.stringify(out)).not.toContain("\ufffd");
    expect(parseHistoryViewObject('{"valid_until":-5}')).toEqual({});
    expect(parseHistoryViewObject('{"valid_until":"1798438400000"}')).toEqual({});
    expect(parseHistoryViewObject(JSON.stringify({ cause: "x".repeat(129) }))).toEqual({});
  });
});
