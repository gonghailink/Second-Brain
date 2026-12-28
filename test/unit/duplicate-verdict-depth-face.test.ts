import { describe, expect, it } from "vitest";
import { parseContradictionVerdict, parseMergeVerdict } from "../../src/capture/duplicate";

const offered = ["id-a", "id-b"];

describe("brain222 duplicate verdict depth face", () => {
  it("flat producer verdicts and brackets inside strings stay intact", () => {
    const merge = JSON.stringify({
      action: "merge", target_id: "id-a",
      merged_content: "brackets {{{ [[[ and \"quote\" stay",
    });
    expect(parseMergeVerdict(merge, offered).mergeAction).toEqual({
      action: "merge", target_id: "id-a",
      merged_content: "brackets {{{ [[[ and \"quote\" stay",
    });
    const contra = JSON.stringify({ contradicts: true, conflicting_id: "id-b", reason: "clash ]]]" });
    expect(parseContradictionVerdict(contra, offered))
      .toEqual({ detected: true, conflicting_id: "id-b", reason: "clash ]]]" });
  });

  it("depth bombs read as the safe verdict, at-cap passes the scan", () => {
    const nest = (n: number) => "[".repeat(n) + "]".repeat(n);
    // Outer object depth 1 + 7 nested arrays = 8, at cap: scan passes,
    // unknown field ignored, replace verdict still read.
    const atCap = `{"action":"replace","target_id":"id-a","x":${nest(7)}}`;
    expect(parseMergeVerdict(atCap, offered).mergeAction)
      .toEqual({ action: "replace", target_id: "id-a" });
    for (const n of [8, 100, 5000]) {
      const bomb = `{"action":"replace","target_id":"id-a","x":${nest(n)}}`;
      expect(parseMergeVerdict(bomb, offered).mergeAction).toEqual({ action: "keep_both" });
      const contraBomb = `{"contradicts":true,"conflicting_id":"id-a","x":${nest(n)}}`;
      expect(parseContradictionVerdict(contraBomb, offered)).toEqual({ detected: false });
    }
    const objectBomb = `{"action":"merge","target_id":"id-a","merged_content":"x","x":${'{"a":'.repeat(100)}1${"}".repeat(100)}}`;
    expect(parseMergeVerdict(objectBomb, offered).mergeAction).toEqual({ action: "keep_both" });
  });
});
