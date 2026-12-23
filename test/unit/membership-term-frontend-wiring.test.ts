import { describe, expect, it } from "vitest";
import { planAnnualTerm } from "../../src/lib/annual-term-core";
import { planBillingPeriodLadder } from "../../src/lib/billing-period-ladder-core";
// @ts-expect-error plain JS client
import annualClient from "../../public/js/membership-annual-term.js";
// @ts-expect-error plain JS client
import ladderClient from "../../public/js/membership-billing-period-ladder.js";
import { readFileSync } from "node:fs";

// 套餐时效前端核查 (2026-12-23): 年付时效 + 四档时效两区有
// 导航/后端白名单面, 前端必须真 mount 拉数渲染, 不许空白区;
// 四档标签/推荐位钉死, 候选折扣明示待定不冒充定版。price=null.
describe("term frontend wiring: annual + ladder mount (price=null)", () => {
  it("both clients expose mount that posts the whitelisted method and renders", async () => {
    const cases = [
      { client: annualClient, method: "annual_term", payload: planAnnualTerm(), needle: "先收未来钱" },
      { client: ladderClient, method: "billing_period_ladder", payload: planBillingPeriodLadder(), needle: "四档时效" },
    ];
    for (const c of cases) {
      expect(typeof c.client.mount).toBe("function");
      let seenBody: any = null;
      const fetchFn = async (_url: string, init: any) => {
        seenBody = JSON.parse(init.body);
        return { ok: true, status: 200, json: async () => ({ ok: true, result: c.payload }) };
      };
      const el = { innerHTML: "" };
      const msg = { textContent: "x" };
      await c.client.mount(el, msg, fetchFn);
      expect(seenBody).toEqual({ column: "membership-switch", method: c.method, args: [] });
      expect(el.innerHTML).toContain(c.needle);
      expect(msg.textContent).toBe("");
    }
  });

  it("mount failure is fail-closed: section stays empty, msg shows unavailable", async () => {
    for (const client of [annualClient, ladderClient]) {
      const el = { innerHTML: "" };
      const msg = { textContent: "" };
      await client.mount(el, msg, async () => { throw new Error("down"); });
      expect(el.innerHTML).toBe("");
      expect(msg.textContent).toContain("暂不可用");
    }
  });

  it("homepage scripts auto-mount into their sections on DOMContentLoaded", () => {
    const annual = readFileSync("public/js/membership-annual-term.js", "utf8");
    const ladder = readFileSync("public/js/membership-billing-period-ladder.js", "utf8");
    expect(annual).toContain("DOMContentLoaded");
    expect(annual).toContain('getElementById("cockpit-membership-annual-term")');
    expect(annual).toContain('getElementById("cockpit-membership-annual-term-msg")');
    expect(ladder).toContain("DOMContentLoaded");
    expect(ladder).toContain('getElementById("cockpit-membership-billing-period-ladder")');
    expect(ladder).toContain('getElementById("cockpit-membership-billing-period-ladder-msg")');
  });

  it("ladder pins labels + annual-only recommendation, candidate discount marked 待定", () => {
    const r = planBillingPeriodLadder() as any;
    const html = ladderClient.renderBillingPeriodLadder(r);
    expect(html).toContain("折扣待定");
    expect(html).toContain("价格待定");
    const badLabel = JSON.parse(JSON.stringify(r));
    badLabel.periods[0].label_zh = "<script>alert(1)</script>";
    expect(() => ladderClient.validateBillingPeriodLadder(badLabel)).toThrow();
    const badRec = JSON.parse(JSON.stringify(r));
    badRec.periods[0].recommended = true;
    expect(() => ladderClient.validateBillingPeriodLadder(badRec)).toThrow();
    const noRec = JSON.parse(JSON.stringify(r));
    noRec.periods[3].recommended = false;
    expect(() => ladderClient.validateBillingPeriodLadder(noRec)).toThrow();
  });
});
