import { describe, expect, it } from "vitest";
import { buildOutcomeUpdate } from "../../src/decisions/outcome";
import { parseDecisionListRow, parseDecisionOutcomeRow } from "../../src/decisions/queries";

const CFG = { reviewDefaultDays: 90, timezone: "UTC" };
const NOW = Date.UTC(2026, 11, 28);
const CONTENT = "Decided to hire Dana 🚀 for the design lead role.";

describe("brain168 decisions numeric tag faces", () => {
  it("a planted negative/fractional rearm count cannot re-arm forever", () => {
    for (const planted of ["review-rearms:-999", "review-rearms:1.5", "review-rearms:0x1", "review-rearms:", "review-rearms:999"]) {
      const u = buildOutcomeUpdate(["ledger:decision", planted], "unknown", CONTENT, NOW, CFG);
      // Unverifiable reads 0, so the writer rewrites a producer shape and
      // the three-unknown stop stays reachable.
      expect(u.nextTags).toContain("review-rearms:1");
      expect(u.reviewAt).toBe(NOW + 90 * 86400000);
      expect(u.reviewsDone).toBe(false);
    }
  });

  it("clean producer counts still advance and stop", () => {
    const second = buildOutcomeUpdate(["ledger:decision", "review-rearms:1"], "unknown", CONTENT, NOW, CFG);
    expect(second.nextTags).toContain("review-rearms:2");
    const done = buildOutcomeUpdate(["ledger:decision", "review-rearms:2"], "unknown", CONTENT, NOW, CFG);
    expect(done.reviewsDone).toBe(true);
    expect(done.reviewAt).toBeNull();
    expect(done.nextTags.some(t => t.startsWith("review-rearms:"))).toBe(false);
  });

  it("only producer-shape confidence values reach calibration", () => {
    for (const planted of ["confidence:999", "confidence:-5", "confidence:0.7", "confidence:1e308", "confidence:0.99", "confidence:"]) {
      expect(parseDecisionOutcomeRow(JSON.stringify(["ledger:decision", planted])).confidence).toBeNull();
    }
    expect(parseDecisionOutcomeRow(JSON.stringify(["ledger:decision", "confidence:0.70"])).confidence).toBe(0.7);
    expect(parseDecisionOutcomeRow(JSON.stringify(["ledger:decision", "confidence:0.05"])).confidence).toBe(0.05);
    // A planted value after a clean one does not overwrite it.
    expect(parseDecisionOutcomeRow(JSON.stringify(["confidence:0.70", "confidence:999"])).confidence).toBe(0.7);
  });

  it("list face echoes the rebuilt count and keeps astral content whole", () => {
    const row = (tags: string[]) => parseDecisionListRow({
      id: "e1", content: CONTENT, created_at: NOW, tags: JSON.stringify(tags),
      when_at: null, edited_since_recorded: 0,
    });
    expect(row(["ledger:decision", "review-rearms:-999"]).rearms).toBe(0);
    expect(row(["ledger:decision", "review-rearms:1.5"]).rearms).toBe(0);
    expect(row(["ledger:decision", "review-rearms:2"]).rearms).toBe(2);
    expect(row(["ledger:decision", "confidence:999"]).confidence).toBeNull();
    const clean = row(["ledger:decision", "confidence:0.70", "review-rearms:1"]);
    expect(clean.confidence).toBe(0.7);
    expect(clean.rearms).toBe(1);
    expect(clean.content).toContain("🚀");
    expect(clean.content).not.toContain("�");
  });
});
