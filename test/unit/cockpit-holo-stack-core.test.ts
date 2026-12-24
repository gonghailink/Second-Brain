import { describe, expect, it } from "vitest";
import {
  HOLO_BLENDS,
  currentHoloStackClaim,
  holoStackLayers,
  planCockpitHoloStack,
  validateHoloStackClaim,
} from "../../src/lib/cockpit-holo-stack-core";

describe("cockpit holo-stack strict validation", () => {
  it("current claim passes, facade_ready strictly false", () => {
    const v = validateHoloStackClaim(currentHoloStackClaim());
    expect(v.ok).toBe(true);
    expect(v.facade_ready).toBe(false);
    expect(v.defects).toEqual([]);
    expect(currentHoloStackClaim().accepted).toBe(false);
    expect(currentHoloStackClaim().price).toBeNull();
  });

  it("boundary values pass, all blends allowed", () => {
    for (const blend of HOLO_BLENDS) {
      const c = { ...currentHoloStackClaim(), blend };
      expect(validateHoloStackClaim(c).ok).toBe(true);
    }
    const edge = {
      ...currentHoloStackClaim(), layers: 8, layer_gap_px: 64,
      perspective_px: 2000, tilt_deg: 30, opacity: 1,
    };
    expect(validateHoloStackClaim(edge).ok).toBe(true);
    const single = {
      ...currentHoloStackClaim(), layers: 1, layer_gap_px: 0,
      perspective_px: 200, tilt_deg: 0, opacity: 0,
    };
    expect(validateHoloStackClaim(single).ok).toBe(true);
  });

  it("out-of-range / non-integer / non-finite rejected", () => {
    const bad = [
      { layers: 0 }, { layers: 9 }, { layers: 2.5 },
      { perspective_px: 199 }, { perspective_px: 2001 },
      { perspective_px: 900.5 }, { layer_gap_px: -1 },
      { layer_gap_px: 65 }, { tilt_deg: 31 }, { tilt_deg: -1 },
      { opacity: 1.1 }, { opacity: -0.1 }, { opacity: NaN },
      { tilt_deg: Infinity }, { layers: NaN },
    ];
    for (const patch of bad) {
      const c = { ...currentHoloStackClaim(), ...patch };
      expect(validateHoloStackClaim(c).ok).toBe(false);
    }
  });

  it("string numbers / boolean impersonation rejected", () => {
    const bad = [
      { layers: "5" }, { opacity: "0.9" }, { tilt_deg: true },
      { enabled: 1 }, { enabled: "true" }, { layer_gap_px: false },
    ];
    for (const patch of bad) {
      const c = { ...currentHoloStackClaim(), ...patch } as never;
      expect(validateHoloStackClaim(c).ok).toBe(false);
    }
  });

  it("blend whitelist is case-sensitive", () => {
    for (const blend of ["SCREEN", "multiply", "", 1, null]) {
      const c = { ...currentHoloStackClaim(), blend } as never;
      expect(validateHoloStackClaim(c).ok).toBe(false);
    }
  });

  it("single layer cannot claim stack depth", () => {
    const gap = { ...currentHoloStackClaim(), layers: 1, tilt_deg: 0 };
    expect(validateHoloStackClaim(gap).defects)
      .toContain("single-layer-gap-claimed");
    const tilt = { ...currentHoloStackClaim(), layers: 1, layer_gap_px: 0 };
    expect(validateHoloStackClaim(tilt).defects)
      .toContain("single-layer-tilt-claimed");
  });

  it("facade/accepted/price impersonation rejected", () => {
    const bad = [
      { facade_ready: true }, { facade_ready: 0 },
      { accepted: true }, { accepted: "false" },
      { price: 0 }, { price: "null" }, { price: 99 },
    ];
    for (const patch of bad) {
      const c = { ...currentHoloStackClaim(), ...patch } as never;
      expect(validateHoloStackClaim(c).ok).toBe(false);
    }
  });

  it("missing / extra / homoglyph / zero-width / fullwidth keys rejected", () => {
    const { opacity: _drop, ...missing } = currentHoloStackClaim();
    expect(validateHoloStackClaim(missing).ok).toBe(false);
    const extra = { ...currentHoloStackClaim(), purchasable: true };
    expect(validateHoloStackClaim(extra).ok).toBe(false);
    // 西里尔 т (U+0442) 伪装 tilt_deg 的 t
    const homo = { ...currentHoloStackClaim(), "тilt_deg": 6 };
    expect(validateHoloStackClaim(homo).ok).toBe(false);
    // 西里尔 ԁ (U+0501) 伪装 enabled 的 d 尾
    const homo2 = { ...currentHoloStackClaim(), "enableԁ": true };
    expect(validateHoloStackClaim(homo2).ok).toBe(false);
    const zw = { ...currentHoloStackClaim(), "layers​": 5 };
    expect(validateHoloStackClaim(zw).ok).toBe(false);
    const fw = { ...currentHoloStackClaim(), "ｌayers": 5 };
    expect(validateHoloStackClaim(fw).ok).toBe(false);
  });

  it("non-object input fail-closed, no throw", () => {
    for (const v of [null, undefined, 42, "x", [], true]) {
      const r = validateHoloStackClaim(v);
      expect(r.ok).toBe(false);
      expect(r.facade_ready).toBe(false);
    }
  });

  it("stack layers: translateZ steps and opacity decay, fail-closed empty", () => {
    const stack = holoStackLayers(currentHoloStackClaim());
    expect(stack).toHaveLength(5);
    expect(stack.map((l) => l.translate_z_px)).toEqual([0, 18, 36, 54, 72]);
    expect(stack[0].opacity).toBe(0.9);
    expect(stack[4].opacity).toBeLessThan(stack[0].opacity);
    expect(stack.every((l) => l.blend === "screen")).toBe(true);
    expect(holoStackLayers({ ...currentHoloStackClaim(), enabled: false }))
      .toEqual([]);
    expect(holoStackLayers({ ...currentHoloStackClaim(), opacity: 0 }))
      .toEqual([]);
    expect(holoStackLayers({ bad: true })).toEqual([]);
    expect(holoStackLayers(null)).toEqual([]);
  });

  it("plan strict: layers, reducedMotion, bad opts", () => {
    const p = planCockpitHoloStack();
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.layers).toBe(5);
      expect(p.stack).toHaveLength(5);
      expect(p.price).toBeNull();
      expect(p.purchasable).toBe(false);
    }
    const rm = planCockpitHoloStack({ reducedMotion: true });
    expect(rm.ok).toBe(true);
    if (rm.ok) expect(rm.claim.tilt_deg).toBe(0);
    const one = planCockpitHoloStack({ layers: 1 });
    expect(one.ok).toBe(true);
    if (one.ok) expect(one.claim.layer_gap_px).toBe(0);
    expect(planCockpitHoloStack({ layers: 99 }).ok).toBe(false);
    expect(planCockpitHoloStack({ layers: "5" as never }).ok).toBe(false);
    expect(planCockpitHoloStack({ reducedMotion: 1 as never }).ok).toBe(false);
    expect(planCockpitHoloStack({ price: 1 } as never).ok).toBe(false);
    expect(planCockpitHoloStack(null as never).ok).toBe(false);
  });
});
