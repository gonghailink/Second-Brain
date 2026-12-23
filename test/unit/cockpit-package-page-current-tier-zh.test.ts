import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS client
import client from "../../public/js/membership-package-page.js";
import { planPackagePage } from "../../src/lib/package-page-core";

// Current tier was machine-only (current_tier) at top level:
// the page named it nowhere in words except a badge on one
// card, so the summary could not be reconciled against the
// entitlement derivation. Backend names it single-source;
// frontend pins the line exact against current_tier. The
// entitlement derivation does not depend on tier config, so
// invalid config still names the current tier honestly.
describe("cockpit package page current tier zh", () => {
  it("current tier line names the derived tier, rendered", () => {
    const free: any = planPackagePage();
    expect(free.current_tier).toBe("free");
    expect(free.current_tier_zh).toBe("当前套餐：免费档");
    expect(client.renderPackagePage(free)).toContain("当前套餐：免费档");
    const entry: any = planPackagePage({ iot_connect: true });
    expect(entry.current_tier_zh).toBe("当前套餐：入门档");
    expect(client.renderPackagePage(entry)).toContain("当前套餐：入门档");
    const medium: any = planPackagePage({
      iot_connect: true,
      storage_expanded: true,
    });
    expect(medium.current_tier_zh).toBe("当前套餐：中级档");
    const advanced: any = planPackagePage({ admin: true });
    expect(advanced.current_tier_zh).toBe("当前套餐：高级档");
    expect(client.renderPackagePage(advanced)).toContain("当前套餐：高级档");
    expect(free.price).toBeNull();
    expect(free.sellable).toBe(0);
  });
  it("invalid config still names current tier; tamper fails closed", () => {
    const bad: any = planPackagePage({ config: null, iot_connect: true });
    expect(bad.config_valid).toBe(false);
    expect(bad.current_tier_zh).toBe("当前套餐：入门档");
    expect(client.renderPackagePage(bad)).toContain("当前套餐：入门档");
    const p: any = planPackagePage();
    p.current_tier_zh = "当前套餐：高级档";
    expect(() => client.validatePackagePage(p)).toThrow();
    const q: any = planPackagePage();
    delete q.current_tier_zh;
    expect(() => client.validatePackagePage(q)).toThrow();
  });
});
