import { describe, expect, it } from "vitest";
import { evaluateMothershipClose } from "../../src/lib/mothership-close-core";
import { evaluateMothershipAcceptanceCloseout } from "../../src/lib/mothership-acceptance-closeout-core";
import { evaluateMothershipTotalAcceptance } from "../../src/lib/mothership-total-acceptance-core";
import { buildCockpitBackends } from "../../src/lib/cockpit-ui-backends";
// @ts-expect-error plain JS client
import closeClient from "../../public/js/mothership-close.js";
// @ts-expect-error plain JS client
import closeoutClient from "../../public/js/mothership-acceptance-closeout.js";
// @ts-expect-error plain JS client
import totalClient from "../../public/js/mothership-total-acceptance.js";
const fakeEnv = () => ({ DB: { prepare: () => ({ bind() { return this; }, async all() { return { results: [] }; }, async first() { return null; }, async run() { return { success: true }; } }) } }) as never;
const KEYS = ["running_costs", "development_token", "survival_reserve", "owner_living_small_share", "cashout"];
const SHARES = { running_costs: 40, development_token: 30, survival_reserve: 20, owner_living_small_share: 10, cashout: 0 };
const ZH = "候选份额运行40%/开发30%/储备20%/店主10%/套现0%(候选未定版)";
describe("candidate shares mothership acceptance faces (price=null)", () => {
  it("close + closeout backend expose candidate_shares exact order/values + candidate flag", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    for (const r of [evaluateMothershipClose(b, { today: "2026-12-23" }) as any, evaluateMothershipAcceptanceCloseout(b, { today: "2026-12-23" }) as any]) {
      expect(Object.keys(r.candidate_shares)).toEqual(KEYS);
      expect(r.candidate_shares).toEqual(SHARES);
      expect(r.shares_are_candidate_not_final).toBe(true);
      expect(r.price).toBeNull(); expect(r.purchasable).toBe(false); expect(r.sellable).toBe(0);
    }
  });
  it("close + closeout + total frontend pin candidate_shares fail-closed and render Chinese", () => {
    const b = buildCockpitBackends(fakeEnv()) as any;
    const close = evaluateMothershipClose(b, { today: "2026-12-23" }) as any;
    const closeout = evaluateMothershipAcceptanceCloseout(b, { today: "2026-12-23" }) as any;
    const total = evaluateMothershipTotalAcceptance(b, { today: "2026-12-23" }) as any;
    expect(closeClient.renderMothershipClose(close)).toContain(ZH);
    expect(closeoutClient.renderMothershipAcceptanceCloseout(closeout)).toContain(ZH);
    expect(totalClient.renderMothershipTotalAcceptance(total)).toContain(ZH);
    const reordered = { cashout: 0, owner_living_small_share: 10, survival_reserve: 20, development_token: 30, running_costs: 40 };
    for (const [validate, r] of [
      [closeClient.validateMothershipClose, close],
      [closeoutClient.validateMothershipAcceptanceCloseout, closeout],
      [totalClient.validateMothershipTotalAcceptance, total],
    ] as const) {
      expect(() => validate({ ...r, candidate_shares: undefined })).toThrow();
      expect(() => validate({ ...r, candidate_shares: { ...SHARES, cashout: 5 } })).toThrow();
      expect(() => validate({ ...r, candidate_shares: reordered })).toThrow();
      expect(() => validate({ ...r, candidate_shares: [40, 30, 20, 10, 0] })).toThrow();
      expect(() => validate({ ...r, shares_are_candidate_not_final: false })).toThrow();
    }
  });
});
