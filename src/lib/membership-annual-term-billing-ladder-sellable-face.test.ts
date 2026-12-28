import { describe, expect, it } from "vitest";
import {
  evaluateAnnualTerm,
  planAnnualTerm,
  planTermCycles,
  validateTermCycle,
} from "./annual-term-core";
import {
  planBillingPeriodLadder,
  validateBillingPeriodLadder,
} from "./billing-period-ladder-core";

describe("membership annual term + billing ladder sellable face", () => {
  it("every return shape carries sellable:0 hard gate", () => {
    const faces = [
      planAnnualTerm(),
      evaluateAnnualTerm({
        start_iso: "2026-01-01T00:00:00.000Z",
        now_iso: "2026-06-01T00:00:00.000Z",
      }),
      planTermCycles(),
      validateTermCycle({ cycle: "annual" }),
      planBillingPeriodLadder(),
    ] as any[];
    for (const f of faces) {
      expect(f.price).toBeNull();
      expect(f.sellable).toBe(0);
      expect(f.purchasable).toBe(false);
      expect(JSON.stringify(f)).not.toContain("�");
    }
    for (const c of planTermCycles().cycles) {
      expect(c.price).toBeNull();
      expect(c.sellable).toBe(0);
      expect(c.purchasable).toBe(false);
      // cycle rows round-trip through the strict validator
      expect(validateTermCycle(c).sellable).toBe(0);
    }
    for (const p of planBillingPeriodLadder().periods) {
      expect(p.price).toBeNull();
      expect(p.sellable).toBe(0);
      expect(p.purchasable).toBe(false);
    }
  });

  it("validators reject a flipped sellable gate", () => {
    expect(() =>
      validateTermCycle({ cycle: "annual", sellable: 1 }),
    ).toThrow();
    expect(() =>
      validateTermCycle({ cycle: "annual", purchasable: true }),
    ).toThrow();
    const ladder = planBillingPeriodLadder() as any;
    expect(validateBillingPeriodLadder(ladder).sellable).toBe(0);
    expect(() =>
      validateBillingPeriodLadder({ ...ladder, sellable: 1 }),
    ).toThrow();
    const flippedRow = {
      ...ladder,
      periods: ladder.periods.map((p: any, i: number) =>
        i === 0 ? { ...p, sellable: 1 } : p,
      ),
    };
    expect(() => validateBillingPeriodLadder(flippedRow)).toThrow();
  });
});
