import { describe, expect, it } from "vitest";
import { planPackagePage } from "../../src/lib/package-page-core";

// The page envelope/card/addon shapes are pinned exact, but
// the core input silently swallowed ghost keys: a caller
// passing sellable/purchasable/price/current_tier believed
// the override took effect while the core planned price=null
// and derived the tier itself. Non-object input crashed with
// a bare TypeError instead of a named fail-closed refusal.
describe("cockpit package page input exact shape", () => {
  it("ghost override keys are refused, never silently swallowed", () => {
    for (const ghost of [
      { sellable: 1 },
      { purchasable: true },
      { price: 100 },
      { current_tier: "advanced" },
      { iot_connect: true, discount: 0.5 },
    ]) {
      expect(() => planPackagePage(ghost as never)).toThrow(
        /unexpected_input_keys/,
      );
    }
  });
  it("non-object input is refused by name, not a bare crash", () => {
    for (const badInput of [null, [], "advanced", 42]) {
      expect(() => planPackagePage(badInput as never)).toThrow(
        /bad_input/,
      );
    }
  });
  it("declared keys still plan, undefined optionals allowed", () => {
    const p: any = planPackagePage({
      admin: undefined,
      iot_connect: true,
      data_interface: undefined,
      storage_expanded: true,
      config: undefined,
    });
    expect(p.current_tier).toBe("medium");
    expect(p.price).toBeNull();
    expect(p.purchasable).toBe(false);
    expect(p.sellable).toBe(0);
    expect((planPackagePage() as any).current_tier).toBe("free");
    expect((planPackagePage({ config: null }) as any).config_valid).toBe(false);
  });
});
