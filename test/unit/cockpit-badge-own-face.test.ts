import { describe, expect, it } from "vitest";
import {
  badgeText,
  badgeVisible,
  currentBadgeClaim,
  planCockpitBadge,
  validateBadgeClaim,
} from "../../src/lib/cockpit-badge-core";

describe("cockpit badge own face", () => {
  it("clean claim passes with sellable 0", () => {
    const v = validateBadgeClaim({ ...currentBadgeClaim(), count: 3 });
    expect(v.ok).toBe(true);
    expect(v.sellable).toBe(0);
    const p = planCockpitBadge({ count: 120, tone: "danger" });
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.sellable).toBe(0);
      expect(p.text).toBe("99+");
      expect(p.visible).toBe(true);
    }
  });

  it("inherited fields read absent, cannot impersonate declaration", () => {
    const claim = Object.create({ count: 5, tone: "danger" });
    Object.assign(claim, currentBadgeClaim());
    delete claim.count;
    const v = validateBadgeClaim(claim);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("missing:count");
    expect(badgeText(claim)).toBe("");
    expect(badgeVisible(claim)).toBe(false);
    const opts = Object.create({ count: 7, tone: "danger" });
    const p = planCockpitBadge(opts);
    expect(p.ok).toBe(true);
    if (p.ok) {
      expect(p.claim.count).toBe(0);
      expect(p.claim.tone).toBe("neutral");
    }
  });

  it("accessor rejected named, getter zero calls", () => {
    let calls = 0;
    const claim = { ...currentBadgeClaim() } as Record<string, unknown>;
    Object.defineProperty(claim, "count", {
      enumerable: true,
      get() { calls++; return 9; },
    });
    const v = validateBadgeClaim(claim);
    expect(v.ok).toBe(false);
    expect(v.defects).toContain("accessor-key:count");
    expect(calls).toBe(0);
    const opts = {};
    Object.defineProperty(opts, "tone", {
      enumerable: true,
      get() { calls++; return "danger"; },
    });
    expect(planCockpitBadge(opts).ok).toBe(false);
    expect(calls).toBe(0);
  });

  it("hidden/symbol/ghost keys reject whole claim", () => {
    const hidden = { ...currentBadgeClaim() } as Record<string, unknown>;
    Object.defineProperty(hidden, "sellable", { value: 1, enumerable: false });
    expect(validateBadgeClaim(hidden).defects).toContain("hidden-key:sellable");
    const sym = { ...currentBadgeClaim(), [Symbol("x")]: 1 };
    expect(validateBadgeClaim(sym).defects).toContain("symbol-key");
    expect(validateBadgeClaim({ ...currentBadgeClaim(), sellable: 1 }).ok)
      .toBe(false);
  });

  it("opts hidden/ghost rejected, sellable 0 on failure", () => {
    const p = planCockpitBadge({ price: 1 } as never);
    expect(p.ok).toBe(false);
    if (!p.ok) expect(p.sellable).toBe(0);
    const opts = { count: 1 } as Record<string, unknown>;
    Object.defineProperty(opts, "tone", { value: "danger", enumerable: false });
    expect(planCockpitBadge(opts).ok).toBe(false);
  });
});
