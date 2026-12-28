import { describe, expect, it } from "vitest";
import { parseContradictionVerdict, parseMergeVerdict } from "../../src/capture/duplicate";
import { parseInsightResponse } from "../../src/insight/reason";

// Brain207: brain137/138 stopped lone surrogates in model verdicts, but a
// literal U+FFFD or control character still published -- merged_content
// rewrote the target entry, insight text landed in the brain/dashboard,
// and the contradiction reason rode into the audit/response.
const offered = ["id-a", "id-b"];
const TEXT = "In March you chose flat pricing; in July you chose usage-based pricing instead.";

describe("brain207 verdict dirty text face", () => {
  it("dirty merged bodies keep both; newline/tab and astral text still merge", () => {
    for (const body of ["merged � fact", "merged \u0000 fact", "merged \u001b[31m fact", "merged \u007f fact"]) {
      const raw = JSON.stringify({ action: "merge", target_id: "id-a", merged_content: body });
      expect(parseMergeVerdict(raw, offered).mergeAction).toEqual({ action: "keep_both" });
    }
    const good = JSON.stringify({
      action: "merge", target_id: "id-a", merged_content: "line one\n\tline two 😀",
    });
    expect(parseMergeVerdict(good, offered).mergeAction).toEqual({
      action: "merge", target_id: "id-a", merged_content: "line one\n\tline two 😀",
    });
  });

  it("dirty contradiction reasons drop; clean astral reason rides", () => {
    for (const reason of ["bad �", "bad \u0007", "two\nlines"]) {
      const raw = JSON.stringify({ contradicts: true, conflicting_id: "id-a", reason });
      expect(parseContradictionVerdict(raw, offered))
        .toEqual({ detected: true, conflicting_id: "id-a", reason: undefined });
    }
    const flagged = JSON.stringify({ action: "contradiction", conflicting_id: "id-a", reason: "bad �" });
    expect(parseMergeVerdict(flagged, offered).contradiction.reason).toBeUndefined();
    const good = JSON.stringify({ contradicts: true, conflicting_id: "id-b", reason: "moved city 😀" });
    expect(parseContradictionVerdict(good, offered).reason).toBe("moved city 😀");
  });

  it("dirty insight text declines; newline and astral text publish intact", () => {
    for (const text of [`${TEXT} �`, `${TEXT} \u0000`, `${TEXT} \u001b[31m`]) {
      const raw = JSON.stringify({ insight: true, shape: "connection", text });
      expect(parseInsightResponse(raw)).toBeNull();
    }
    const good = parseInsightResponse(JSON.stringify({
      insight: true, shape: "connection", text: `${TEXT}\nSecond sentence 😀 here.`,
    }));
    expect(good?.text).toContain("\nSecond sentence 😀");
    expect(good?.text).not.toContain("�");
  });
});
