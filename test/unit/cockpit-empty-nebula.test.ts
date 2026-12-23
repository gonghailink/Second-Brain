import { describe, expect, it } from "vitest";
// @ts-ignore plain JS client
import client from "../../public/js/cockpit-empty-nebula.js";
import {
  EMPTY_NEBULA_FACES, generateEmptyNebula, planCockpitEmptyNebula,
} from "../../src/lib/cockpit-empty-nebula-core";

describe("cockpit empty-state nebula", () => {
  it("deterministic nebula blobs and stars per seed", () => {
    const a = generateEmptyNebula("nexus-empty-skill_center", ["c1", "c2", "c3"]);
    expect(a).toEqual(generateEmptyNebula("nexus-empty-skill_center", ["c1", "c2", "c3"]));
    expect(generateEmptyNebula("other", ["c1"])).not.toEqual(a);
    expect(a.blobs).toHaveLength(5);
    expect(a.stars).toHaveLength(90);
    for (const b of a.blobs) {
      expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x).toBeLessThanOrEqual(1);
      expect(b.radius).toBeGreaterThan(0);
    }
    for (const s of a.stars) {
      expect(s.x).toBeGreaterThanOrEqual(0); expect(s.x).toBeLessThan(1);
      expect(s.r).toBeGreaterThan(0);
    }
  });

  it("every face empty shows nebula guide + one action, price null", () => {
    expect(EMPTY_NEBULA_FACES).toHaveLength(9);
    for (const face of EMPTY_NEBULA_FACES) {
      const r: any = planCockpitEmptyNebula({ face, count: 0 });
      expect(r.ok).toBe(true);
      expect(r.show_empty).toBe(true);
      expect(r.price).toBeNull(); expect(r.purchasable).toBe(false);
      expect(r.star_count).toBe(r.stars.length);
      expect(r.guide_zh.length).toBeGreaterThan(0);
      expect(r.action_key.length).toBeGreaterThan(0);
      expect(r.action_zh.length).toBeGreaterThan(0);
      expect(client.validEmptyNebula(r)).toBe(true);
    }
  });

  it("not empty hides nebula; reduced motion static", () => {
    const full: any = planCockpitEmptyNebula({ face: "works_shelf", count: 3 });
    expect(full.ok).toBe(true); expect(full.show_empty).toBe(false);
    expect(full.reason).toBe("not_empty"); expect(full.star_count).toBe(0);
    expect(full.guide_zh).toBeNull();
    expect(client.validEmptyNebula(full)).toBe(true);
    const still: any = planCockpitEmptyNebula({ face: "orders", reducedMotion: true });
    expect(still.motion_enabled).toBe(false);
    expect(still.show_empty).toBe(true);
  });

  it("unknown face, bad count, non-boolean motion named refusals; tamper rejected", () => {
    expect((planCockpitEmptyNebula({ face: "nope" as never }) as any).reason)
      .toBe("unknown_face");
    expect((planCockpitEmptyNebula({ count: -1 }) as any).reason)
      .toBe("count_must_be_nonnegative_integer");
    expect((planCockpitEmptyNebula({ count: 1.5 }) as any).reason)
      .toBe("count_must_be_nonnegative_integer");
    expect((planCockpitEmptyNebula({ motion: "yes" as never }) as any).reason)
      .toBe("motion_must_be_boolean");
    const good: any = planCockpitEmptyNebula({ face: "skill_center" });
    expect(client.validEmptyNebula({ ...good, price: 9 })).toBe(false);
    expect(client.validEmptyNebula({ ...good, star_count: 1 })).toBe(false);
    expect(client.validEmptyNebula({ ...good, guide_zh: "" })).toBe(false);
    expect(client.validEmptyNebula(null)).toBe(false);
  });
});
