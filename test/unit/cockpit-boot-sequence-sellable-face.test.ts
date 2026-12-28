import { describe, expect, it } from "vitest";
import { planCockpitBootSequence } from "../../src/lib/cockpit-boot-sequence-core";

describe("cockpit boot sequence sellable face", () => {
  it("all return shapes carry sellable:0 hard gate", () => {
    const shapes = [
      planCockpitBootSequence(),
      planCockpitBootSequence({ density: "basic", motion: false }),
      planCockpitBootSequence({ sellable: 1 } as never),
      planCockpitBootSequence({ density: "ultra" }),
      planCockpitBootSequence({ motion: "yes" } as never),
      planCockpitBootSequence({ reducedMotion: 1 } as never),
      planCockpitBootSequence(null as never),
    ];
    for (const r of shapes) {
      expect(r.sellable).toBe(0);
      expect(r.purchasable).toBe(false);
      expect(r.price).toBeNull();
      expect(JSON.stringify(r)).not.toContain("\uFFFD");
    }
    expect(shapes[0].ok).toBe(true);
    expect(shapes[2].ok).toBe(false);
  });
});
