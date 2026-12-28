import { describe, expect, it } from "vitest";
import { planCockpitFpsGuard } from "../../src/lib/cockpit-fps-guard-core";

describe("cockpit fps guard sellable face", () => {
  it("every plan shape carries sellable:0 hard gate, zero U+FFFD", () => {
    const shapes = [
      planCockpitFpsGuard({ density: "luxury", motion: true, reducedMotion: false }),
      planCockpitFpsGuard({ density: "basic", motion: false }),
      planCockpitFpsGuard({ sellable: 1 } as never),
      planCockpitFpsGuard({ density: "🚀" as never }),
      planCockpitFpsGuard({ motion: "yes" as never }),
      planCockpitFpsGuard({ reducedMotion: 1 as never }),
    ];
    for (const s of shapes) {
      expect(s.price).toBeNull();
      expect(s.sellable).toBe(0);
      expect(s.purchasable).toBe(false);
      expect(JSON.stringify(s)).not.toContain("\uFFFD");
    }
    expect(shapes[0].ok).toBe(true);
    expect(shapes.slice(2).every((s) => !s.ok)).toBe(true);
  });
});
