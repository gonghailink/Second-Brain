import { describe, expect, it } from "vitest";
import {
  DEGRADED_VISUAL_METHODS,
  degradedGuestSession,
  isDegradedVisualMethod,
  planCockpitDegradedRender,
} from "../../src/lib/cockpit-degraded-render-core";

describe("cockpit degraded render own face", () => {
  it("registry frozen, plan methods are a copy", () => {
    expect(Object.isFrozen(DEGRADED_VISUAL_METHODS)).toBe(true);
    const plan = planCockpitDegradedRender();
    expect(plan.methods).not.toBe(DEGRADED_VISUAL_METHODS);
    (plan.methods as string[]).push("place_order");
    const again = planCockpitDegradedRender();
    expect(again.methods).not.toContain("place_order");
    expect(again.method_count).toBe(DEGRADED_VISUAL_METHODS.length);
    expect(
      isDegradedVisualMethod("membership-switch", "place_order"),
    ).toBe(false);
    expect(plan.price).toBeNull();
  });

  it("guest session fails closed on unverifiable clock", () => {
    for (const bad of [Infinity, -Infinity, NaN, 0, -5, 1.5, 2 ** 60]) {
      expect(degradedGuestSession(bad).exp).toBe(0);
    }
    const ok = degradedGuestSession(1798426700);
    expect(ok.exp).toBe(1798426700 + 300);
    expect(ok.userId).toBe("guest-degraded-render");
    expect(ok.role).toBe("member");
  });
});
