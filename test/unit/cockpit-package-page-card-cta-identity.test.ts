import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";

// Addon buttons carry per-addon aria-labels, but the four tier
// card buttons are bare: three paid cards render the identical
// 价格待定 button with no tier identity (screen reader cannot
// tell entry from advanced). Each card CTA must name its tier.
describe("cockpit package page card cta identity", () => {
  it("each card button aria-label names its tier and cta", () => {
    const p: any = planPackagePage();
    const html = client.renderPackagePage(p);
    expect(html).toContain('aria-label="免费档 当前套餐"');
    expect(html).toContain('aria-label="入门档 价格待定"');
    expect(html).toContain('aria-label="中级档 价格待定"');
    expect(html).toContain('aria-label="高级档 价格待定"');
    expect(html.match(/<button disabled>价格待定<\/button>/g)).toBeNull();
    expect(p.price).toBeNull();
    expect(p.sellable).toBe(0);
  });

  it("current tier follows the user, identity follows the card", () => {
    const p: any = planPackagePage({ iot_connect: true, data_interface: true });
    const html = client.renderPackagePage(p);
    expect(html).toContain('aria-label="高级档 当前套餐"');
    expect(html).toContain('aria-label="免费档 免费档"');
    expect(html).toContain('aria-label="中级档 价格待定"');
  });
});
