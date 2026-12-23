import { describe, expect, it } from "vitest";
import client from "../../public/js/cockpit-opening-ceremony.js";
import {
  generateCeremonyStars, planCockpitOpeningCeremony,
} from "../../src/lib/cockpit-opening-ceremony-core";

describe("cockpit opening ceremony", () => {
  it("deterministic stars converge onto badge rings", () => {
    const a = generateCeremonyStars("nexus", 300, 3);
    expect(a).toEqual(generateCeremonyStars("nexus", 300, 3));
    expect(generateCeremonyStars("other", 300, 3)).not.toEqual(a);
    for (const s of a) {
      expect(s.x).toBeGreaterThanOrEqual(0); expect(s.x).toBeLessThan(1);
      expect(s.ring).toBeGreaterThanOrEqual(0); expect(s.ring).toBeLessThan(3);
      expect(s.delay).toBeGreaterThanOrEqual(0); expect(s.delay).toBeLessThan(1);
    }
    expect(new Set(a.map((s: any) => s.ring))).toEqual(new Set([0, 1, 2]));
  });
  it("tier badge, phases, admin superset, price null", () => {
    const free: any = planCockpitOpeningCeremony({ tier: "free" });
    const high: any = planCockpitOpeningCeremony({ tier: "high", firstLogin: true });
    expect(free.ok).toBe(true); expect(free.price).toBeNull();
    expect(free.purchasable).toBe(false); expect(free.skip_allowed).toBe(true);
    expect(free.badge.rings).toBe(1); expect(high.badge.rings).toBe(4);
    expect(high.star_count).toBeGreaterThan(free.star_count);
    expect(high.star_count).toBe(high.stars.length);
    expect(high.phases.map((p: any) => p.key))
      .toEqual(["starmap_converge", "badge_ignite", "hatch_open"]);
    expect(high.total_ms).toBe(3000);
    expect(high.greeting_zh).toBe("欢迎登舱");
    const admin: any = planCockpitOpeningCeremony({ tier: "free", admin: true });
    expect(admin.badge.rings).toBe(4);
    expect(admin.badge.label_zh).toBe("管理员舱徽");
  });
  it("reduced motion instant, garbage refused", () => {
    const calm: any = planCockpitOpeningCeremony({ tier: "medium", reducedMotion: true });
    expect(calm.motion_enabled).toBe(false);
    expect(calm.total_ms).toBe(0);
    expect(calm.star_count).toBe(calm.stars.length);
    expect(planCockpitOpeningCeremony({ tier: "ultra" as never }).ok).toBe(false);
    expect(planCockpitOpeningCeremony({ motion: "yes" as never }).ok).toBe(false);
    expect(planCockpitOpeningCeremony({ admin: 1 as never }).ok).toBe(false);
  });
  it("client validator rejects tampered payloads", () => {
    const r: any = planCockpitOpeningCeremony({ tier: "entry" });
    expect((client as any).validCeremony(r)).toBe(true);
    expect((client as any).validCeremony({ ...r, star_count: r.star_count + 1 })).toBe(false);
    expect((client as any).validCeremony({ ...r, price: 9 })).toBe(false);
    expect((client as any).validCeremony({ ...r, skip_allowed: false })).toBe(false);
    expect((client as any).validCeremony(null)).toBe(false);
  });
});
