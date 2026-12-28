import { describe, expect, it } from "vitest";
import client from "../../public/js/cockpit-opening-ceremony.js";
import { planCockpitOpeningCeremony } from
  "../../src/lib/cockpit-opening-ceremony-core";

describe("cockpit opening ceremony own face", () => {
  it("inherited tier/admin/motion/seed do not impersonate settings", () => {
    const proto = { tier: "high", admin: true, firstLogin: true,
      motion: false, reducedMotion: true, seed: "proto-seed" };
    const r: any = planCockpitOpeningCeremony(Object.create(proto));
    expect(r.ok).toBe(true);
    expect(r.tier).toBe("free"); expect(r.admin).toBe(false);
    expect(r.badge.rings).toBe(1); expect(r.motion_enabled).toBe(true);
    expect(r.first_login).toBe(false); expect(r.sellable).toBe(0);
    const hidden: any = { tier: "free" };
    Object.defineProperty(hidden, "admin", { value: true, enumerable: false });
    const h: any = planCockpitOpeningCeremony(hidden);
    expect(h.ok).toBe(false);
    expect(h.reason).toBe("invalid_opening_ceremony_input");
    expect(h.sellable).toBe(0); expect(h.purchasable).toBe(false);
  });
  it("ghost/symbol/accessor/null/array rejected named, getter never called", () => {
    let calls = 0;
    const acc: any = {};
    Object.defineProperty(acc, "admin",
      { enumerable: true, get() { calls++; return true; } });
    for (const bad of [{ sellable: 1 }, { [Symbol("x")]: 1 }, acc,
      null, [], "free", 42]) {
      const r: any = planCockpitOpeningCeremony(bad as never);
      expect(r.ok).toBe(false);
      expect(r.reason).toBe("invalid_opening_ceremony_input");
      expect(r.sellable).toBe(0); expect(r.purchasable).toBe(false);
      expect(JSON.stringify(r)).not.toContain("\uFFFD");
    }
    expect(calls).toBe(0);
  });
  it("clean shape and present-undefined pass, prior reasons and seed gate kept", () => {
    const r: any = planCockpitOpeningCeremony({ tier: "entry",
      admin: undefined, firstLogin: undefined, motion: undefined,
      reducedMotion: undefined, seed: "星图-seed" });
    expect(r.ok).toBe(true); expect(r.badge.rings).toBe(2);
    expect(r.sellable).toBe(0); expect(r.price).toBeNull();
    expect((client as any).validCeremony(r)).toBe(true);
    expect((client as any).validCeremony({ ...r, sellable: 1 })).toBe(false);
    const noGate = { ...r }; delete noGate.sellable;
    expect((client as any).validCeremony(noGate)).toBe(false);
    expect((planCockpitOpeningCeremony({ tier: "ultra" as never }) as any)
      .reason).toBe("unknown_tier");
    expect((planCockpitOpeningCeremony({ admin: 1 as never }) as any)
      .reason).toBe("admin_must_be_boolean");
    expect((planCockpitOpeningCeremony({ motion: "yes" as never }) as any)
      .reason).toBe("motion_must_be_boolean");
    expect((planCockpitOpeningCeremony({ seed: 7 as never }) as any)
      .reason).toBe("seed_must_be_string");
    for (const seed of ["\uD800x", "bad\uFFFD", "x".repeat(129), "a\u0001b"]) {
      const bad: any = planCockpitOpeningCeremony({ seed });
      expect(bad.ok).toBe(false); expect(bad.reason).toBe("invalid_seed");
      expect(bad.sellable).toBe(0);
    }
    expect(planCockpitOpeningCeremony({ seed: "" }).ok).toBe(true);
  });
});
