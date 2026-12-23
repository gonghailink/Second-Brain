import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";

// Card checklist was boolean-only: the frontend rebuilt
// ✓/— symbols itself, so no Chinese line named what each
// tier includes/excludes in words and nothing reconciled
// the rendered list against the backend superset. Backend
// derives checklist_line_zh single source; frontend pins
// it exact against checklist and renders it. Invalid
// config still names it (features, not config numerics).
// price=null, sellable=0.
describe("cockpit package page checklist line zh", () => {
  it("each card names included/excluded features, rendered", () => {
    const p: any = planPackagePage();
    expect(p.cards.map((c: any) => c.checklist_line_zh)).toEqual([
      "包含：购买商品、单聊 · 不包含：万物互联、群聊、矩阵群聊、数据接口",
      "包含：购买商品、单聊、万物互联 · 不包含：群聊、矩阵群聊、数据接口",
      "包含：购买商品、单聊、万物互联、群聊 · 不包含：矩阵群聊、数据接口",
      "包含：购买商品、单聊、万物互联、群聊、矩阵群聊、数据接口",
    ]);
    const html = client.renderPackagePage(p);
    expect(html).toContain("包含：购买商品、单聊、万物互联、群聊 · 不包含：矩阵群聊、数据接口");
    expect(p.price).toBeNull();
    expect(p.sellable).toBe(0);
  });
  it("invalid config still names checklist (features, not numerics)", () => {
    const bad: any = planPackagePage({ config: null });
    expect(bad.cards[0].checklist_line_zh).toContain("包含：购买商品、单聊");
    expect(client.renderPackagePage(bad)).toContain("包含：购买商品、单聊");
  });
  it("tampered/missing checklist line fails closed", () => {
    for (const mutate of [
      (p: any) => { p.cards[0].checklist_line_zh = "包含：购买商品、单聊、数据接口"; },
      (p: any) => { p.cards[3].checklist_line_zh = "包含：购买商品"; },
      (p: any) => { delete p.cards[1].checklist_line_zh; },
    ]) {
      const p: any = JSON.parse(JSON.stringify(planPackagePage()));
      mutate(p);
      expect(() => client.validatePackagePage(p)).toThrow();
    }
  });
});
