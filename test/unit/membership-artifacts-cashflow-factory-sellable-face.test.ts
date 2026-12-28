import { describe, expect, it } from "vitest";
import {
  planArtifactsWiring,
  planColdBackup,
  planRepoToken,
  validateArtifactsWiringInput,
} from "../../src/lib/artifacts-wiring-core";
import {
  evaluateCashflowSurvival,
  planCashflowSurvival,
} from "../../src/lib/cashflow-survival-core";
import {
  evaluateAgainstBigFactory,
  planBigFactoryPriceReference,
  validateBigFactoryPriceReferencePlan,
} from "../../src/lib/big-factory-price-reference-core";

const gate = { price: null, sellable: 0, purchasable: false };

describe("member artifacts/cashflow/big-factory sellable face", () => {
  it("all shapes carry the hard gate, zero U+FFFD", () => {
    const shapes: any[] = [
      planArtifactsWiring({ userId: "usr-m1", operation: "push", opsUsedToday: 0 }),
      planArtifactsWiring({ userId: "../etc", operation: "push", opsUsedToday: 0 }),
      planArtifactsWiring({ userId: "usr-m1", operation: "nuke", opsUsedToday: 0 }),
      planArtifactsWiring({ userId: "usr-m1", operation: "push", opsUsedToday: -1 }),
      validateArtifactsWiringInput({ userId: "usr-m1", operation: "push", opsUsedToday: 0 }),
      validateArtifactsWiringInput(null),
      validateArtifactsWiringInput({ userId: "usr-m1" }),
      planRepoToken({ userId: "usr-m1", scope: "read", ttlSeconds: 600 }),
      planRepoToken({ userId: "usr-m1", scope: "admin", ttlSeconds: 600 }),
      planColdBackup({ userId: "usr-m1" }),
      planColdBackup({ userId: "../etc" }),
      planCashflowSurvival(),
      evaluateCashflowSurvival({
        cash_units: 1000, deferred_liability_units: 900,
        monthly_recognised_units: 80, monthly_burn_units: 50,
      }),
      planBigFactoryPriceReference(),
      evaluateAgainstBigFactory({ candidate_usd_monthly: 25 }),
    ];
    for (const s of shapes) {
      expect(s).toMatchObject(gate);
      expect(JSON.stringify(s)).not.toContain("�");
    }
  });

  it("big-factory validator rejects a flipped sellable gate", () => {
    const good = JSON.parse(JSON.stringify(planBigFactoryPriceReference()));
    expect(validateBigFactoryPriceReferencePlan(good)).toBeTruthy();
    expect(() => validateBigFactoryPriceReferencePlan({ ...good, sellable: 1 })).toThrow();
    const missing = { ...good };
    delete missing.sellable;
    expect(() => validateBigFactoryPriceReferencePlan(missing)).toThrow();
  });
});
