import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";

// The per-card anchor band line was rebuilt in the frontend
// (参考锚 $low–$high/月 · 年付付10用12 · 价格待定 / 免费),
// unpinned against the backend card: a drift could drop the
// 价格待定 honesty suffix or the annual pair and read the
// candidate anchor as a final price. Backend derives
// anchor_line_zh single source; frontend pins it exact and
// renders it. Invalid config exposes no line.
describe("cockpit package page anchor line zh", () => {
  it("backend names the anchor line per card, free never pending", () => {
    const p: any = planPackagePage();
    expect(p.cards.map((c: any) => c.anchor_line_zh)).toEqual([
      "免费",
      "参考锚 $9–$15/月 · 年付付10用12 · 价格待定",
      "参考锚 $20–$30/月 · 年付付10用12 · 价格待定",
      "参考锚 $50–$60/月 · 年付付10用12 · 价格待定",
    ]);
    const html = client.renderPackagePage(p);
    expect(html).toContain("参考锚 $20–$30/月 · 年付付10用12 · 价格待定");
    expect(html).not.toContain("免费 · 价格待定");
    expect(p.price).toBeNull();
    expect(p.sellable).toBe(0);
  });
  it("tampered anchor line fails closed, invalid config none", () => {
    const p: any = planPackagePage();
    const tampered = JSON.parse(JSON.stringify(p));
    tampered.cards[2].anchor_line_zh = "参考锚 $20–$30/月";
    expect(() => client.validatePackagePage(tampered)).toThrow();
    const bad: any = planPackagePage({ config: null });
    expect(bad.cards.every((c: any) => c.anchor_line_zh === null)).toBe(true);
    expect(client.renderPackagePage(bad)).not.toContain("参考锚");
  });
});
