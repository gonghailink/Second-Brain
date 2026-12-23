import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";

// Upgrade-gain line named numeric deltas only: the feature a
// higher tier actually unlocks (entry 万物互联, medium 群聊,
// advanced 矩阵群聊/数据接口) was left to diffing checklists
// card by card. Backend appends the feature gain single
// source; frontend pins it exact, tamper fails closed.
describe("cockpit package page vs current feature gain", () => {
  it("free user: each higher card names newly unlocked features, rendered", () => {
    const p: any = planPackagePage();
    const byTier = Object.fromEntries(p.cards.map((c: any) => [c.tier, c]));
    expect(byTier.entry.vs_current_line_zh).toContain("新增功能：万物互联");
    expect(byTier.medium.vs_current_line_zh).toContain("新增功能：万物互联、群聊");
    expect(byTier.advanced.vs_current_line_zh).toContain(
      "新增功能：万物互联、群聊、矩阵群聊、数据接口",
    );
    const html = client.renderPackagePage(p);
    expect(html).toContain("新增功能：万物互联、群聊、矩阵群聊、数据接口");
    expect(p.price).toBeNull();
    expect(p.sellable).toBe(0);
  });
  it("medium user: advanced names only matrix/data gain; tamper fails closed", () => {
    const p: any = planPackagePage({ iot_connect: true, storage_expanded: true });
    const byTier = Object.fromEntries(p.cards.map((c: any) => [c.tier, c]));
    expect(byTier.advanced.vs_current_line_zh).toContain("新增功能：矩阵群聊、数据接口");
    expect(byTier.advanced.vs_current_line_zh).not.toContain("新增功能：万物互联");
    expect(client.renderPackagePage(p)).toContain(byTier.advanced.vs_current_line_zh);
    for (const mutate of [
      (q: any) => {
        q.cards[3].vs_current_line_zh = q.cards[3].vs_current_line_zh.replace(
          "矩阵群聊、数据接口",
          "数据接口",
        );
      },
      (q: any) => {
        q.cards[1].vs_current_line_zh += " · 新增功能：数据接口";
      },
    ]) {
      const q: any = JSON.parse(JSON.stringify(planPackagePage()));
      mutate(q);
      expect(() => client.validatePackagePage(q)).toThrow();
    }
  });
});
