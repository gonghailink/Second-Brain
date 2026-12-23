import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";

// Entry tier includes iot_connect (2 devices, 300M, choose one
// source) but no group chat / 1G expansion; the page derived
// current_tier from iot alone as medium, so an entry user was
// shown the medium card as 当前套餐 and entry was never current
// (frontend already pins entry as a valid current tier).
// storage_expanded (1G) is the medium distinguisher.
describe("cockpit package page entry current tier", () => {
  it("iot without expansion is entry current, medium recommended", () => {
    const p: any = planPackagePage({ iot_connect: true });
    expect(p.current_tier).toBe("entry");
    expect(p.cards.map((c: any) => c.is_current)).toEqual([false, true, false, false]);
    expect(p.cards[1].cta.label_zh).toBe("当前套餐");
    expect(p.cards.map((c: any) => c.recommended)).toEqual([false, false, true, false]);
    const html = client.renderPackagePage(p);
    expect(html).toContain("当前套餐");
    expect(html).toContain("推荐");
    expect(p.price).toBeNull();
    expect(p.sellable).toBe(0);
  });
  it("iot with storage expansion is medium, no recommend badge", () => {
    const p: any = planPackagePage({ iot_connect: true, storage_expanded: true });
    expect(p.current_tier).toBe("medium");
    expect(p.cards.map((c: any) => c.is_current)).toEqual([false, false, true, false]);
    expect(p.cards.every((c: any) => c.recommended === false)).toBe(true);
    expect(client.renderPackagePage(p)).not.toContain("推荐");
  });
  it("expansion alone never skips tiers, garbage throws", () => {
    expect((planPackagePage({ storage_expanded: true }) as any).current_tier).toBe("free");
    expect(
      (planPackagePage({ iot_connect: true, storage_expanded: true, data_interface: true }) as any)
        .current_tier,
    ).toBe("advanced");
    expect(() => planPackagePage({ storage_expanded: "yes" as never })).toThrow();
  });
});
