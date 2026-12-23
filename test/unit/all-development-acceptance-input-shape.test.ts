import { describe, expect, it } from "vitest";
import { evaluateAllDevelopmentAcceptance } from "../../src/lib/all-development-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
describe("all development acceptance input shape 全部开发验收入参精确 (price=null)", () => {
  it("ghost claim keys rejected, fake/non-string today rejected, honest today passes", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    for (const ghost of [{ sellable: 1 }, { purchasable: true }, { price: 1 }, { can_open_income: true }, { transactions: 1 }]) {
      expect(() => evaluateAllDevelopmentAcceptance(b, { today: "2026-12-23", ...ghost })).toThrow();
    }
    expect(() => evaluateAllDevelopmentAcceptance(b, { today: "2026-02-30" })).toThrow();
    expect(() => evaluateAllDevelopmentAcceptance(b, { today: 20261223 as never })).toThrow();
    const r = evaluateAllDevelopmentAcceptance(b, { today: "2026-12-23" }) as any;
    expect(r.acceptance_pass).toBe(true); expect(r.price).toBeNull(); expect(r.sellable).toBe(0); expect(r.deployed).toBe(false);
  });
});
