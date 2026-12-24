import { describe, expect, it } from "vitest";
import {
  currentUpgradeLockClaim,
  planCockpitUpgradeLock,
  upgradeLockCss,
  validateUpgradeLockClaim,
} from "../../src/lib/cockpit-upgrade-lock-core";

const good = () => ({ ...currentUpgradeLockClaim() });

describe("cockpit-upgrade-lock-core strict validation", () => {
  it("current claim passes, facade stays not ready", () => {
    const v = validateUpgradeLockClaim(good());
    expect(v.ok).toBe(true);
    expect(v.facade_ready).toBe(false);
    expect(v.defects).toEqual([]);
    expect(good().lock_style).toBe("grey-lock");
    expect(good().locked_count).toBe(4);
  });

  it("boundary values and all styles/tiers pass", () => {
    expect(validateUpgradeLockClaim({
      ...good(), lock_style: "blur", blur_px: 24, overlay_opacity: 1,
      icon_size_px: 64, locked_count: 999, tier_required: "high",
    }).ok).toBe(true);
    expect(validateUpgradeLockClaim({
      ...good(), lock_style: "teaser", blur_px: 0, overlay_opacity: 0,
      icon_size_px: 16, locked_count: 0, tier_required: "mid",
      show_upgrade_hint: false,
    }).ok).toBe(true);
  });

  it("out of range / non-integer / non-finite rejected", () => {
    for (const bad of [
      { blur_px: -1 }, { blur_px: 25 }, { blur_px: NaN },
      { overlay_opacity: -0.1 }, { overlay_opacity: 1.1 },
      { overlay_opacity: Infinity }, { icon_size_px: 15 },
      { icon_size_px: 65 }, { locked_count: -1 },
      { locked_count: 1000 }, { locked_count: 1.5 },
    ]) {
      expect(validateUpgradeLockClaim({ ...good(), ...bad }).ok)
        .toBe(false);
    }
  });

  it("string numbers and boolean impersonation rejected", () => {
    for (const bad of [
      { blur_px: "0" }, { overlay_opacity: "0.55" },
      { locked_count: true }, { enabled: 1 }, { enabled: "true" },
      { show_upgrade_hint: 0 }, { show_upgrade_hint: null },
    ]) {
      expect(validateUpgradeLockClaim({ ...good(), ...bad }).ok)
        .toBe(false);
    }
  });

  it("lock_style/tier pinned, open/free impersonation rejected", () => {
    for (const bad of [
      { lock_style: "open" }, { lock_style: "unlocked" },
      { lock_style: "GREY-LOCK" }, { tier_required: "free" },
      { tier_required: "ENTRY" }, { tier_required: "vip" },
    ]) {
      expect(validateUpgradeLockClaim({ ...good(), ...bad }).ok)
        .toBe(false);
    }
  });

  it("style/blur mismatch rejected", () => {
    expect(validateUpgradeLockClaim({
      ...good(), lock_style: "blur", blur_px: 0,
    }).ok).toBe(false);
    expect(validateUpgradeLockClaim({
      ...good(), lock_style: "grey-lock", blur_px: 8,
    }).ok).toBe(false);
  });

  it("purchasable/facade/accepted/price impersonation rejected", () => {
    for (const bad of [
      { purchasable: true }, { facade_ready: true }, { accepted: true },
      { price: 0 }, { price: 99 }, { price: "null" },
      { price: undefined },
    ]) {
      expect(validateUpgradeLockClaim({ ...good(), ...bad }).ok)
        .toBe(false);
    }
  });

  it("missing/extra/homoglyph/zero-width/fullwidth keys rejected", () => {
    const missing: Record<string, unknown> = { ...good() };
    delete missing.lock_style;
    expect(validateUpgradeLockClaim(missing).ok).toBe(false);
    expect(validateUpgradeLockClaim({ ...good(), extra: 1 }).ok)
      .toBe(false);
    // Cyrillic т (U+0442), ԁ (U+0501)
    expect(validateUpgradeLockClaim({
      ...good(), "lock_sтyle": "grey-lock",
    }).ok).toBe(false);
    expect(validateUpgradeLockClaim({ ...good(), "enableԁ": true }).ok)
      .toBe(false);
    expect(validateUpgradeLockClaim({ ...good(), "enabled​": true }).ok)
      .toBe(false);
    expect(validateUpgradeLockClaim({ ...good(), "ｅｎａｂｌｅｄ": true }).ok)
      .toBe(false);
  });

  it("non-object fail-closed without throwing", () => {
    for (const bad of [null, undefined, 42, "x", [], new Date()]) {
      const v = validateUpgradeLockClaim(bad);
      expect(v.ok).toBe(false);
      expect(v.facade_ready).toBe(false);
    }
  });

  it("css grey-lock overlay, invalid/disabled/no-locked empty", () => {
    const css = upgradeLockCss(good());
    expect(css).toContain("filter:grayscale(1)");
    expect(css).toContain("cursor:not-allowed");
    expect(upgradeLockCss({
      ...good(), lock_style: "blur", blur_px: 12,
    })).toContain("backdrop-filter:blur(12px)");
    expect(upgradeLockCss({ ...good(), enabled: false })).toBe("");
    expect(upgradeLockCss({ ...good(), locked_count: 0 })).toBe("");
    expect(upgradeLockCss({ ...good(), lock_style: "open" })).toBe("");
    expect(upgradeLockCss(null)).toBe("");
  });

  it("plan strict opts, reducedMotion drops filter not lock", () => {
    const p = planCockpitUpgradeLock(good(), { reducedMotion: true });
    expect(p.ok).toBe(true);
    expect(p.purchasable).toBe(false);
    expect(p.css).toContain("filter:none");
    expect(p.css).toContain("cursor:not-allowed");
    expect(planCockpitUpgradeLock(good(), {}).ok).toBe(true);
    expect(planCockpitUpgradeLock(good(), { unlock: true }).ok)
      .toBe(false);
    expect(planCockpitUpgradeLock(good(), { reducedMotion: 1 }).ok)
      .toBe(false);
    expect(planCockpitUpgradeLock(good(), null).ok).toBe(false);
  });
});
