import { describe, expect, it } from "vitest";
// @ts-ignore plain JS client
import client from "../../public/js/cockpit-control-room-layout.js";
import { planCockpitControlRoomLayout } from "../../src/lib/cockpit-control-room-layout-core";

const plan: any = planCockpitControlRoomLayout;

describe("cockpit control room layout own face", () => {
  it("inherited opts never impersonate declared settings; hidden rejected", () => {
    const inherited = Object.create({
      viewportWidth: 390, density: "basic", motion: false, reducedMotion: true,
    });
    const r = plan(inherited);
    expect(r.ok).toBe(true);
    expect(r.viewport_width).toBe(1440);
    expect(r.gap_px).toBe(18);
    expect(r.motion_enabled).toBe(true);
    expect(r.sellable).toBe(0);
    const hidden: any = {};
    Object.defineProperty(hidden, "density", { value: "basic", enumerable: false });
    expect(plan(hidden)).toMatchObject({
      ok: false, reason: "invalid_control_room_layout_input", sellable: 0, purchasable: false,
    });
  });
  it("ghost/symbol/accessor/null/array rejected named, getter never called", () => {
    let calls = 0;
    const accessor: any = {};
    Object.defineProperty(accessor, "density", {
      enumerable: true, get() { calls++; return calls % 2 ? "basic" : "luxury"; },
    });
    const cases = [
      { sellable: 1 }, { [Symbol("x")]: 1 }, accessor, null, [], "luxury",
    ];
    for (const c of cases) {
      const r = plan(c);
      expect(r).toMatchObject({
        ok: false, reason: "invalid_control_room_layout_input",
        price: null, sellable: 0, purchasable: false,
      });
      expect(JSON.stringify(r)).not.toContain("\uFFFD");
    }
    expect(calls).toBe(0);
  });
  it("clean shape + present-undefined unchanged; existing reasons + client gate kept", () => {
    const r = plan({ viewportWidth: 390, density: "basic", motion: undefined, reducedMotion: undefined });
    expect(r.ok).toBe(true);
    expect(r.viewport_width).toBe(390);
    expect(r.gap_px).toBe(12);
    expect(r.motion_enabled).toBe(true);
    expect(r.sellable).toBe(0);
    expect(client.validControlRoomLayout(r)).toBe(true);
    expect(client.validControlRoomLayout({ ...r, sellable: 1 })).toBe(false);
    const { sellable, ...noGate } = r;
    expect(client.validControlRoomLayout(noGate)).toBe(false);
    expect(plan({ density: "ultra" })).toMatchObject({ ok: false, reason: "unknown_density", sellable: 0 });
    expect(plan({ motion: "yes" })).toMatchObject({ ok: false, reason: "motion_must_be_boolean", sellable: 0 });
    expect(plan({ reducedMotion: "yes" })).toMatchObject({ ok: false, reason: "reduced_motion_must_be_boolean", sellable: 0 });
    expect(plan({ viewportWidth: 100 })).toMatchObject({ ok: false, reason: "viewport_width_out_of_range", sellable: 0 });
    expect(plan({ viewportWidth: Number.NaN })).toMatchObject({ ok: false, reason: "viewport_width_out_of_range", sellable: 0 });
  });
});
