import { describe, expect, it } from "vitest";
import { dataSourceFusionVerdict } from "../../src/lib/data-source-fusion-verdict-core";

const full = {
  locks: { official: true, cross: true, liveGrab: true },
  licence: "verified_ok",
  firstGrabReleased: true,
  memberSwitchOn: true,
  tierMapped: true,
  commercialDoublePass: true,
};

describe("data source fusion verdict core", () => {
  it("fully locked+licensed+released: collect/supply/research open, sellable hard 0", () => {
    const v = dataSourceFusionVerdict(full);
    expect(v.collectable).toBe(true);
    expect(v.suppliable).toBe(true);
    expect(v.researchable).toBe(true);
    expect(v.researchLevel).toBe("citable");
    expect(v.sellable).toBe(false);
    expect(v.reasons).toEqual(["sellable_gate_closed"]);
  });

  it("missing any one lock cell closes all four conclusions", () => {
    for (const cell of ["official", "cross", "liveGrab"] as const) {
      const v = dataSourceFusionVerdict({
        ...full,
        locks: { ...full.locks, [cell]: false },
      });
      expect(v.collectable).toBe(false);
      expect(v.suppliable).toBe(false);
      expect(v.sellable).toBe(false);
      expect(v.researchable).toBe(false);
      expect(v.researchLevel).toBe("signal_only");
      expect(v.locksComplete).toBe(false);
    }
  });

  it("licence stopped/unverified closes collect and supply even with switch on", () => {
    for (const licence of ["stopped", "conditional_unverified", "bogus"]) {
      const v = dataSourceFusionVerdict({ ...full, licence });
      expect(v.collectable).toBe(false);
      expect(v.suppliable).toBe(false);
      expect(v.researchLevel).toBe("signal_only");
    }
  });

  it("first grab not released: no collect/supply, research still citable", () => {
    const v = dataSourceFusionVerdict({ ...full, firstGrabReleased: false });
    expect(v.collectable).toBe(false);
    expect(v.suppliable).toBe(false);
    expect(v.researchable).toBe(true);
    expect(v.reasons).toContain("first_grab_not_released");
  });

  it("switch off or tier unmapped: collectable but not suppliable", () => {
    expect(
      dataSourceFusionVerdict({ ...full, memberSwitchOn: false }).suppliable,
    ).toBe(false);
    const v = dataSourceFusionVerdict({ ...full, tierMapped: false });
    expect(v.collectable).toBe(true);
    expect(v.suppliable).toBe(false);
  });

  it("inherited/accessor fields never impersonate a verified source", () => {
    let getterCalls = 0;
    const planted = Object.create(full);
    const v1 = dataSourceFusionVerdict(planted);
    expect(v1.collectable).toBe(false);
    expect(v1.locksComplete).toBe(false);
    const withGetter = {
      ...full,
      get licence() {
        getterCalls += 1;
        return "verified_ok";
      },
    };
    const v2 = dataSourceFusionVerdict(withGetter);
    expect(getterCalls).toBe(0);
    expect(v2.collectable).toBe(false);
    expect(dataSourceFusionVerdict(null).researchLevel).toBe("signal_only");
    expect(dataSourceFusionVerdict("x").collectable).toBe(false);
  });
});
