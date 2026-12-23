import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";

// Medium was marked 推荐 unconditionally (valid config): an
// advanced user was "recommended" a downgrade and a medium
// user saw 当前套餐+推荐 double badges. Recommend medium only
// to users below it (free/entry); price=null unchanged.
describe("cockpit package page recommended below current", () => {
  it("free user still sees medium recommended", () => {
    const p: any = planPackagePage();
    expect(p.current_tier).toBe("free");
    expect(p.cards.map((c: any) => c.recommended)).toEqual([false, false, true, false]);
    expect(client.renderPackagePage(p)).toContain("推荐");
    expect(p.price).toBeNull();
    expect(p.sellable).toBe(0);
  });
  it("medium/advanced users get no 推荐 badge", () => {
    for (const input of [{ iot_connect: true, storage_expanded: true }, { admin: true }]) {
      const p: any = planPackagePage(input);
      expect(p.cards.every((c: any) => c.recommended === false)).toBe(true);
      expect(client.renderPackagePage(p)).not.toContain("推荐");
    }
  });
  it("tampered recommended on/above current fails closed", () => {
    for (const mutate of [
      (p: any) => { p.cards[2].recommended = true; },
      (p: any) => { p.cards[3].recommended = true; },
    ]) {
      const p: any = JSON.parse(JSON.stringify(planPackagePage({ admin: true })));
      mutate(p);
      expect(() => client.renderPackagePage(p)).toThrow();
    }
    const p: any = JSON.parse(JSON.stringify(planPackagePage()));
    p.cards[2].recommended = false;
    expect(() => client.renderPackagePage(p)).toThrow();
  });
});
