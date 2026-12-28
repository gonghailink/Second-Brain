import { describe, expect, it } from "vitest";
import { planCockpitLuxuryFrame } from "../../src/lib/cockpit-luxury-frame-core";

describe("cockpit luxury frame own face", () => {
  it("inherited density/motion/reducedMotion/seed do not impersonate declared settings", () => {
    const proto = { density: "basic", motion: false, reducedMotion: true, seed: "inherited" };
    const r: any = planCockpitLuxuryFrame(Object.create(proto));
    expect(r.ok).toBe(true);
    expect(r.density).toBe("luxury");
    expect(r.trace_count).toBe(20);
    expect(r.motion_enabled).toBe(true);
    expect(r.sellable).toBe(0); expect(r.purchasable).toBe(false); expect(r.price).toBeNull();
    const hidden: any = {};
    Object.defineProperty(hidden, "density", { value: "basic", enumerable: false });
    expect(planCockpitLuxuryFrame(hidden).ok).toBe(false);
  });
  it("ghost/symbol/accessor/null/array rejected whole, getter never called", () => {
    let calls = 0;
    const evil: any = {};
    Object.defineProperty(evil, "density", { enumerable: true, get() { calls++; return "basic"; } });
    for (const bad of [{ sellable: 1 }, { [Symbol("x")]: 1 }, evil, null, []]) {
      const r: any = planCockpitLuxuryFrame(bad as never);
      expect(r.ok).toBe(false);
      expect(r.reason).toBe("invalid_luxury_frame_input");
      expect(r.sellable).toBe(0); expect(r.purchasable).toBe(false);
      expect(JSON.stringify(r)).not.toContain("�");
    }
    expect(calls).toBe(0);
  });
  it("clean shape and present-undefined keep working, existing reasons preserved", () => {
    const r: any = planCockpitLuxuryFrame({
      density: undefined, motion: undefined, reducedMotion: undefined, seed: undefined,
    } as never);
    expect(r.ok).toBe(true); expect(r.density).toBe("luxury"); expect(r.motion_enabled).toBe(true);
    const basic: any = planCockpitLuxuryFrame({ density: "basic", seed: "星图✨" });
    expect(basic.ok).toBe(true); expect(basic.trace_count).toBe(10);
    expect((planCockpitLuxuryFrame({ density: "ultra" as never }) as any).reason).toBe("unknown_density");
    expect((planCockpitLuxuryFrame({ motion: "yes" as never }) as any).reason).toBe("motion_must_be_boolean");
    expect((planCockpitLuxuryFrame({ reducedMotion: 1 as never }) as any).reason)
      .toBe("reduced_motion_must_be_boolean");
    expect((planCockpitLuxuryFrame({ seed: "bad�seed" }) as any).reason).toBe("invalid_seed");
    expect((planCockpitLuxuryFrame({ seed: "x".repeat(129) }) as any).reason).toBe("invalid_seed");
  });
});
