import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";

// Higher cards listed only their own quotas: what an upgrade
// actually gains over the current tier was named nowhere, so
// users had to subtract card by card. Backend derives
// vs_current_line_zh per higher card from config values
// (改数值不发版); current/lower honestly null (already
// included, never a downgrade pitch), invalid config null.
describe("cockpit package page vs current delta", () => {
  it("free user sees exact gains per higher card, rendered", () => {
    const p: any = planPackagePage();
    const byTier = Object.fromEntries(p.cards.map((c: any) => [c.tier, c]));
    expect(byTier.free.vs_current_line_zh).toBeNull();
    expect(byTier.entry.vs_current_line_zh).toBe(
      "比当前多：容量+296 MB · 设备+2台 · 群+0个 · 数据源+1个 · 新增功能：万物互联",
    );
    expect(byTier.medium.vs_current_line_zh).toBe(
      "比当前多：容量+1020 MB · 设备+5台 · 群+1个 · 数据源不限量 · 新增功能：万物互联、群聊",
    );
    expect(byTier.advanced.vs_current_line_zh).toContain("设备+100台");
    const html = client.renderPackagePage(p);
    expect(html).toContain(byTier.entry.vs_current_line_zh);
    expect(html).toContain(byTier.medium.vs_current_line_zh);
    expect(p.price).toBeNull();
    expect(p.sellable).toBe(0);
  });
  it("medium user: lower/current null, advanced data both unlimited named; invalid config null; tamper fails closed", () => {
    const p: any = planPackagePage({ iot_connect: true, storage_expanded: true });
    const byTier = Object.fromEntries(p.cards.map((c: any) => [c.tier, c]));
    expect(byTier.free.vs_current_line_zh).toBeNull();
    expect(byTier.entry.vs_current_line_zh).toBeNull();
    expect(byTier.medium.vs_current_line_zh).toBeNull();
    expect(byTier.advanced.vs_current_line_zh).toBe(
      "比当前多：容量+9 GB · 设备+95台 · 群+9个 · 数据源同为不限量 · 新增功能：矩阵群聊、数据接口",
    );
    expect(client.renderPackagePage(p)).toContain(byTier.advanced.vs_current_line_zh);
    const bad: any = planPackagePage({ config: null });
    expect(bad.cards.every((c: any) => c.vs_current_line_zh === null)).toBe(true);
    expect(client.renderPackagePage(bad)).not.toContain("比当前多");
    for (const mutate of [
      (q: any) => { q.cards[1].vs_current_line_zh = "比当前多：容量+999 GB · 设备+999台 · 群+999个 · 数据源+999个"; },
      (q: any) => { q.cards[0].vs_current_line_zh = "比当前多：容量+1 GB"; },
      (q: any) => { q.cards[2].vs_current_line_zh = null; },
      (q: any) => { delete q.cards[1].vs_current_line_zh; },
    ]) {
      const q: any = JSON.parse(JSON.stringify(planPackagePage()));
      mutate(q);
      expect(() => client.validatePackagePage(q)).toThrow();
    }
  });
});
