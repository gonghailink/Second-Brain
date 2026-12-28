import { describe, expect, it } from "vitest";
import { parseContradictionVerdict, parseMergeVerdict } from "../../src/capture/duplicate";

const offered = ["id-a", "id-b"];
const lone = "\\ud800";

describe("brain137 merge verdict face", () => {
  it("rejects unbounded/lone-surrogate merged bodies, keeps whole astral text", () => {
    const huge = JSON.stringify({ action: "merge", target_id: "id-a", merged_content: "x".repeat(401) });
    expect(parseMergeVerdict(huge, offered).mergeAction).toEqual({ action: "keep_both" });
    const bad = `{"action":"merge","target_id":"id-a","merged_content":"ok ${lone} tail"}`;
    expect(parseMergeVerdict(bad, offered).mergeAction).toEqual({ action: "keep_both" });
    const good = JSON.stringify({ action: "merge", target_id: "id-a", merged_content: "  merged 😀 fact  " });
    expect(parseMergeVerdict(good, offered).mergeAction).toEqual({
      action: "merge", target_id: "id-a", merged_content: "merged 😀 fact",
    });
  });

  it("only offered string ids and exact actions can rewrite", () => {
    for (const text of [
      JSON.stringify({ action: "replace", target_id: "id-foreign" }),
      JSON.stringify({ action: "replace", target_id: 7 }),
      JSON.stringify({ action: "MERGE", target_id: "id-a", merged_content: "x" }),
      JSON.stringify({ action: "merge", target_id: "id-a", merged_content: 42 }),
      "not json",
    ]) {
      expect(parseMergeVerdict(text, offered).mergeAction).toEqual({ action: "keep_both" });
    }
    expect(parseMergeVerdict(JSON.stringify({ action: "replace", target_id: "id-b" }), offered).mergeAction)
      .toEqual({ action: "replace", target_id: "id-b" });
  });

  it("contradiction needs boolean true; reason bounded or dropped", () => {
    const denied = JSON.stringify({ contradicts: "false", conflicting_id: "id-a", reason: "no" });
    expect(parseContradictionVerdict(denied, offered)).toEqual({ detected: false });
    const longReason = JSON.stringify({ contradicts: true, conflicting_id: "id-a", reason: "r".repeat(201) });
    expect(parseContradictionVerdict(longReason, offered))
      .toEqual({ detected: true, conflicting_id: "id-a", reason: undefined });
    const loneReason = `{"contradicts":true,"conflicting_id":"id-a","reason":"bad ${lone}"}`;
    expect(parseContradictionVerdict(loneReason, offered).reason).toBeUndefined();
    const good = JSON.stringify({ contradicts: true, conflicting_id: "id-b", reason: "moved city 😀" });
    expect(parseContradictionVerdict(good, offered))
      .toEqual({ detected: true, conflicting_id: "id-b", reason: "moved city 😀" });
    const flagged = JSON.stringify({ action: "contradiction", conflicting_id: "id-a", reason: 9 });
    expect(parseMergeVerdict(flagged, offered).contradiction)
      .toEqual({ detected: true, conflicting_id: "id-a", reason: undefined });
  });
});
