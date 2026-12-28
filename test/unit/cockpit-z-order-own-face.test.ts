import { describe, expect, it } from "vitest";
import {
  Z_BANDS,
  judgeZOrder,
  planCockpitZOrder,
} from "../../src/lib/cockpit-z-order-core";

describe("cockpit z-order own face", () => {
  it("canonical ladder passes, sellable 0 on every return", () => {
    const v: any = judgeZOrder(Z_BANDS);
    expect(v.ok).toBe(true);
    expect(v.bands).toBe(12);
    expect(v.sellable).toBe(0);
    const p: any = planCockpitZOrder();
    expect(p.ok).toBe(true);
    expect(p.sellable).toBe(0);
    expect(p.price).toBeNull();
    expect(p.purchasable).toBe(false);
    expect(p.bands.glass_columns).toBe(40);
    const bad: any = judgeZOrder([["a", 5], ["b", 5]]);
    expect(bad.ok).toBe(false);
    expect(bad.named).toBe("z_order_not_strict:a>=b");
    expect(bad.sellable).toBe(0);
  });

  it("inherited/hidden silent never impersonates declared silent", () => {
    const inherited: any = Object.create({ silent: true });
    expect(planCockpitZOrder(inherited).ok).toBe(true);
    const hidden: any = {};
    Object.defineProperty(hidden, "silent", { value: true, enumerable: false });
    expect(planCockpitZOrder(hidden).ok).toBe(true);
    expect(planCockpitZOrder({ silent: undefined } as never).ok).toBe(true);
    expect(() => planCockpitZOrder({ silent: true })).toThrow(
      "z_order_silent_forbidden",
    );
    expect(() => planCockpitZOrder({ silent: "yes" } as never)).toThrow(
      "z_order_silent_must_be_boolean",
    );
  });

  it("ghost/symbol/accessor/null/array opts reject, getter never invoked", () => {
    let calls = 0;
    const accessor: any = {};
    Object.defineProperty(accessor, "silent", {
      enumerable: true,
      get() { calls++; return false; },
    });
    for (const bad of [{ sellable: 0 }, { [Symbol("x")]: 1 }, accessor, null, []]) {
      expect(() => planCockpitZOrder(bad as never)).toThrow(
        "invalid_z_order_input",
      );
    }
    expect(calls).toBe(0);
  });

  it("dirty/duplicate/non-finite bands reject by name, no echo", () => {
    const cases: [unknown, string][] = [
      [[["a", 1], ["a", 2]], "z_band_duplicate:a"],
      [[["bad\uD800", 1]], "z_band_name_invalid"],
      [[["bad\uFFFD", 1]], "z_band_name_invalid"],
      [[["x".repeat(65), 1]], "z_band_name_invalid"],
      [[["a", Number.NaN]], "z_band_value_invalid:a"],
      [[["a", Infinity]], "z_band_value_invalid:a"],
      [[["a", "1"]], "z_band_value_invalid:a"],
      ["nope", "invalid_z_band_input"],
      [Array.from({ length: 65 }, (_, i) => ["b" + i, i]), "invalid_z_band_input"],
    ];
    for (const [bands, named] of cases) {
      const v: any = judgeZOrder(bands as never);
      expect(v.ok).toBe(false);
      expect(v.named).toBe(named);
      expect(v.sellable).toBe(0);
      expect(JSON.stringify(v)).not.toContain("\uFFFD");
    }
    // Clean astral band name passes.
    expect(judgeZOrder([["星云🚀", 1], ["nav", 2]]).ok).toBe(true);
  });

  it("accessor/ghost/hole band entries reject, getter never invoked", () => {
    let calls = 0;
    const accessorTuple: any = ["a", 1];
    Object.defineProperty(accessorTuple, "1", {
      enumerable: true,
      get() { calls++; return 1; },
    });
    const ghostTuple: any = ["a", 1];
    ghostTuple.sellable = 0;
    const ghostLadder: any = [["a", 1]];
    ghostLadder.extra = true;
    const holeLadder: any = [["a", 1], , ["b", 2]];
    const hiddenTuple: any = ["a", 1];
    Object.defineProperty(hiddenTuple, "0", { value: "a", enumerable: false });
    for (const bad of [
      [accessorTuple], [ghostTuple], ghostLadder, holeLadder, [hiddenTuple],
    ]) {
      const v: any = judgeZOrder(bad);
      expect(v.ok).toBe(false);
      expect(v.named).toBe("invalid_z_band_input");
    }
    expect(calls).toBe(0);
  });
});
