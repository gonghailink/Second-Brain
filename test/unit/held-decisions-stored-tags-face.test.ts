import { describe, expect, it } from "vitest";
import { heldKey, heldSetFrom } from "../../src/compression/digest";
import { parseDecisionOutcomeRow } from "../../src/decisions/queries";

// Body134: heldSetFrom and the decisions calibration parser bare-parsed
// stored tags unbounded — an oversized corrupt column whole-parsed, and
// unbounded/lone-surrogate elements entered the held set (where a surrogate
// key never matches the clean tag) and calibration tags.
describe("held/decisions stored tags face", () => {
  it("held set rebuilds by producer shape", () => {
    const held = heldSetFrom([
      { workspace_id: "ws1", tags: JSON.stringify(["topic-a", "conflict-held", "bad\ud800tag", "x".repeat(600), 7]) },
      { workspace_id: "ws1", tags: '"topic-b"' },
      { workspace_id: "ws1", tags: "{broken" },
      { workspace_id: "ws1", tags: JSON.stringify(["y".repeat(300 * 1024)]) },
      { workspace_id: 42, tags: JSON.stringify(["topic-c"]) },
      { workspace_id: "ws\ud800", tags: JSON.stringify(["topic-d"]) },
      { workspace_id: "", tags: JSON.stringify(["topic-e", "party 🎉"]) },
    ]);
    expect(held.has(heldKey("ws1", "topic-a"))).toBe(true);
    expect(held.has(heldKey("ws1", "conflict-held"))).toBe(true);
    expect(held.has(heldKey("", "topic-e"))).toBe(true);
    expect(held.has(heldKey("", "party 🎉"))).toBe(true);
    expect(held.size).toBe(4);
    for (const key of held) expect(key).not.toContain("\ud800");
  });

  it("decisions outcome row drops corrupt stored tags, keeps clean ones", () => {
    const clean = parseDecisionOutcomeRow(JSON.stringify(["ledger:decision", "confidence:0.8", "outcome:right", "bad\ud800", "z".repeat(600)]));
    expect(clean.confidence).toBe(0.8);
    expect(clean.outcome).toBe("right");
    expect(clean.tags).toEqual(["ledger:decision", "confidence:0.8", "outcome:right"]);

    for (const bad of ['"outcome:right"', "{broken", JSON.stringify(["q".repeat(300 * 1024)])]) {
      const row = parseDecisionOutcomeRow(bad);
      expect(row.outcome).toBeNull();
      expect(row.tags).toEqual([]);
    }
  });
});
