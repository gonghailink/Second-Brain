import { describe, expect, it } from "vitest";
import { planCockpitDegradedRender } from "../../src/lib/cockpit-degraded-render-core";

describe("cockpit degraded render sellable face", () => {
  it("plan carries sellable=0 hard gate", () => {
    const p = planCockpitDegradedRender();
    expect(p.sellable).toBe(0);
    expect(p.purchasable).toBe(false);
    expect(p.price).toBeNull();
    expect(p.degraded).toBe(true);
    expect(p.data_methods_degraded).toBe(false);
    expect(JSON.stringify(p)).not.toContain("\uFFFD");
  });
});
