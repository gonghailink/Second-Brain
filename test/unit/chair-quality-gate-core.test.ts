import { describe, expect, it } from "vitest";
import { evaluateQualityGate, type Delivery } from "../../src/lib/chair-quality-gate-core";
const d = (diagramLine: string | null, extra: Partial<Delivery> = {}): Delivery => ({
  diagramLine, evidenceRerunnable: true, spotChecked: false, spotCheckPassed: null, ...extra,
});
const base = { emptySlotMinutes: 0, avatarNoContentMinutes: 0, price: null as null };
describe("chair quality gate", () => {
  it("no deliveries is not a pass", () => {
    expect(evaluateQualityGate({ ...base, deliveries: [] }).verdict).toBe("NO_DELIVERIES");
  });
  it("delivery without diagram line is piece only", () => {
    const r = evaluateQualityGate({ ...base, deliveries: [d(null)] });
    expect(r.trueWorkRate).toBe(0);
  });
  it("same diagram line counts once", () => {
    const r = evaluateQualityGate({ ...base, deliveries: [d("a"), d("a"), d("b")] });
    expect(r.uniqueDiagramLines).toBe(2);
    expect(r.trueWorkRate).toBeCloseTo(2 / 3);
  });
  it("non-rerunnable evidence does not cross a line", () => {
    const r = evaluateQualityGate({ ...base, deliveries: [d("a", { evidenceRerunnable: false })] });
    expect(r.trueWorkDeliveries).toBe(0);
  });
  it("spot-check failure returns whole batch", () => {
    const r = evaluateQualityGate({ ...base, deliveries: [d("a", { spotChecked: true, spotCheckPassed: false })] });
    expect(r.verdict).toBe("RETURN_BATCH");
    expect(r.returnRate).toBe(1);
  });
  it("spot-check pass keeps batch", () => {
    const r = evaluateQualityGate({ ...base, deliveries: [d("a", { spotChecked: true, spotCheckPassed: true })] });
    expect(r.verdict).toBe("PASS");
  });
  it("empty slot over 1 minute is chair deviation", () => {
    const r = evaluateQualityGate({ ...base, emptySlotMinutes: 1.01, deliveries: [d("a")] });
    expect(r.verdict).toBe("CHAIR_DEVIATION");
  });
  it("empty slot exactly 1 minute is not deviation", () => {
    const r = evaluateQualityGate({ ...base, emptySlotMinutes: 1, deliveries: [d("a")] });
    expect(r.chairDeviation).toBe(false);
  });
  it("avatar no content over 2 minutes is deviation", () => {
    const r = evaluateQualityGate({ ...base, avatarNoContentMinutes: 2.5, deliveries: [d("a")] });
    expect(r.chairDeviation).toBe(true);
  });
  it("non-null price is rejected", () => {
    expect(() => evaluateQualityGate({ ...base, price: 1 as never, deliveries: [] })).toThrow();
  });
  it("negative minutes rejected", () => {
    expect(() => evaluateQualityGate({ ...base, emptySlotMinutes: -1, deliveries: [] })).toThrow();
  });
  it("return rate uses checked denominator", () => {
    const r = evaluateQualityGate({ ...base, deliveries: [
      d("a", { spotChecked: true, spotCheckPassed: true }),
      d("b", { spotChecked: true, spotCheckPassed: false }),
      d("c"),
    ]});
    expect(r.returnRate).toBe(0.5);
  });
});
