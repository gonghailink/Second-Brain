import { describe, expect, it } from "vitest";
import { evaluateAllDevelopmentClose } from "../../src/lib/all-development-close-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("all development close input exact shape (price=null)", () => {
  it("only optional today; ghost claim keys and fake dates rejected fail-closed", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const ok = evaluateAllDevelopmentClose(b, { today: "2026-12-23" }) as any;
    expect(ok.close_pass).toBe(true);
    expect(ok.price).toBeNull(); expect(ok.deployed).toBe(false); expect(ok.can_deploy).toBe(false);
    for (const ghost of [
      { sellable: 1 }, { purchasable: true }, { price: 9 }, { can_open_income: true },
      { transactions: 1 }, { total_ready: true }, { deploy: {} }, { development_complete: true },
    ]) {
      expect(() => evaluateAllDevelopmentClose(b, { today: "2026-12-23", ...ghost })).toThrow();
    }
    expect(() => evaluateAllDevelopmentClose(b, { today: "2026-02-30" })).toThrow();
    expect(() => evaluateAllDevelopmentClose(b, { today: 20261223 as never })).toThrow();
    expect(() => evaluateAllDevelopmentClose(b, { today: "2026-12-23", can_deploy: true })).toThrow();
  });
});
