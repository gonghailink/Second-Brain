import { describe, expect, it } from "vitest";
import { planFleetMedalRank } from "../../src/lib/cockpit-fleet-medal-rank-core";
import { planCockpitEmptyNebula } from "../../src/lib/cockpit-empty-nebula-core";
import { planCockpitOpeningCeremony } from "../../src/lib/cockpit-opening-ceremony-core";
import { validateCockpitAiBrainAsset } from "../../src/lib/cockpit-ai-brain-asset";

// Prototype keys must never impersonate a legitimate tier/face/kind:
// `in` walks the prototype chain, so "toString"/"constructor" passed
// the gate and the inherited function became the spec (crash or an
// undefined face). Gates must recognize own keys only.
const PROTO_KEYS = ["toString", "constructor", "__proto__",
  "hasOwnProperty", "valueOf"];

describe("cockpit prototype-key gates", () => {
  it("fleet medal tier gate rejects prototype keys, legit tier ok", () => {
    for (const tier of PROTO_KEYS) {
      const r: any = planFleetMedalRank({ tier });
      expect(r.ok).toBe(false);
      expect(r.reason).toBe("unknown_tier");
      expect(r.price).toBeNull();
    }
    // Admin superset must not rescue a malformed tier either.
    expect((planFleetMedalRank(
      { tier: "constructor", isAdmin: true }) as any).ok).toBe(false);
    expect((planFleetMedalRank({ tier: 3 as never }) as any).reason)
      .toBe("unknown_tier");
    const good: any = planFleetMedalRank({ tier: "free" });
    expect(good.ok).toBe(true);
    expect(good.tier_zh).toBeTruthy();
  });

  it("empty nebula face gate rejects prototype keys, legit face ok", () => {
    for (const face of PROTO_KEYS) {
      const r: any = planCockpitEmptyNebula({ face: face as never });
      expect(r.ok).toBe(false);
      expect(r.reason).toBe("unknown_face");
    }
    expect((planCockpitEmptyNebula(
      { face: null as never }) as any).ok).toBe(true); // null = default
    const good: any = planCockpitEmptyNebula({});
    expect(good.ok).toBe(true);
    expect(good.label_zh).toBeTruthy();
    expect(good.star_count).toBeGreaterThan(0);
  });

  it("opening ceremony tier gate rejects prototype keys, legit ok", () => {
    for (const tier of PROTO_KEYS) {
      const r: any = planCockpitOpeningCeremony({ tier: tier as never });
      expect(r.ok).toBe(false);
      expect(r.reason).toBe("unknown_tier");
      // Admin badge must not launder a malformed tier name.
      expect((planCockpitOpeningCeremony(
        { tier: tier as never, admin: true }) as any).ok).toBe(false);
    }
    const good: any = planCockpitOpeningCeremony({ tier: "free" });
    expect(good.ok).toBe(true);
    expect(good.badge.label_zh).toBeTruthy();
    expect(good.star_count).toBeGreaterThan(0);
  });

  it("ai brain asset kind gate rejects prototype keys, legit ok", () => {
    const good = {
      id: "brain-glow-main", kind: "image",
      url: "/assets/brain/brain-glow-main.webp", mime: "image/webp",
      bytes: 248_120, width: 1024, height: 1024,
      sha256: "a".repeat(64), license: "proprietary",
      source: "nexus-prime-design", alt_zh: "发光大脑",
    };
    for (const kind of PROTO_KEYS) {
      const r: any = validateCockpitAiBrainAsset({ ...good, kind });
      expect(r.ok).toBe(false);
      expect(r.reason).toBe("unknown_kind");
      expect(r.price).toBeNull();
    }
    expect(validateCockpitAiBrainAsset(good).ok).toBe(true);
  });
});
