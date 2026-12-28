import { describe, expect, it } from "vitest";
import client from "../../public/js/cockpit-deep-space.js";
import { planCockpitDeepSpace } from "../../src/lib/cockpit-deep-space-core";

describe("cockpit deep-space sellable face", () => {
  it("every return shape carries sellable:0 hard gate, zero U+FFFD", () => {
    const shapes: any[] = [
      planCockpitDeepSpace({ density: "luxury" }),
      planCockpitDeepSpace({ density: "basic", motion: false }),
      planCockpitDeepSpace(null as never),
      planCockpitDeepSpace({ density: "ultra" as never }),
      planCockpitDeepSpace({ motion: "yes" as never }),
      planCockpitDeepSpace({ reducedMotion: "yes" as never }),
      planCockpitDeepSpace({ seed: 7 as never }),
      planCockpitDeepSpace({ seed: "\uFFFD" }),
    ];
    for (const r of shapes) {
      expect(r.sellable).toBe(0);
      expect(r.purchasable).toBe(false);
      expect(r.price).toBeNull();
      expect(JSON.stringify(r)).not.toContain("\uFFFD");
    }
    expect(shapes[0].ok).toBe(true);
    expect(shapes.slice(2).every((r) => r.ok === false)).toBe(true);
  });
  it("client validator rejects flipped or missing sellable", () => {
    const r: any = planCockpitDeepSpace({ density: "basic" });
    expect((client as any).validDeepSpace(r)).toBe(true);
    expect((client as any).validDeepSpace({ ...r, sellable: 1 })).toBe(false);
    const { sellable, ...missing } = r;
    expect((client as any).validDeepSpace(missing)).toBe(false);
  });
});
