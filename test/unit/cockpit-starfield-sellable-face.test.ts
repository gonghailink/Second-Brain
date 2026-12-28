import { describe, expect, it } from "vitest";
import client from "../../public/js/cockpit-starfield.js";
import { planCockpitStarfield } from "../../src/lib/cockpit-starfield-core";

describe("cockpit starfield sellable face", () => {
  it("every return shape carries sellable:0 hard gate, zero U+FFFD", () => {
    const shapes: any[] = [
      planCockpitStarfield({ density: "luxury" }),
      planCockpitStarfield({ density: "basic", motion: false }),
      planCockpitStarfield(null as never),
      planCockpitStarfield({ density: "ultra" as never }),
      planCockpitStarfield({ motion: "yes" as never }),
      planCockpitStarfield({ reducedMotion: "yes" as never }),
      planCockpitStarfield({ seed: "\uFFFD" }),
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
    const r: any = planCockpitStarfield({ density: "basic" });
    expect((client as any).validStarfield(r)).toBe(true);
    expect((client as any).validStarfield({ ...r, sellable: 1 })).toBe(false);
    const { sellable, ...missing } = r;
    expect((client as any).validStarfield(missing)).toBe(false);
  });
});
