import { describe, expect, it } from "vitest";
import { decideSoundSettings } from "../../src/lib/cockpit-sound-design-core";

describe("cockpit sound settings own face", () => {
  it("inherited enabled/volume/categories do not impersonate declared settings", () => {
    const inherited = Object.create({
      enabled: true, volume: 90,
      categories: { operation: false, ritual: false, notify: false },
    });
    expect(decideSoundSettings(inherited).ok).toBe(false);
    // Inherited categories whole-object reads absent -> defaults,
    // inherited nested category reads absent -> default true.
    const ownTop = Object.assign(
      Object.create({ categories: { operation: false } }),
      { enabled: true, volume: 50 });
    const r1 = decideSoundSettings(ownTop);
    expect(r1.ok && r1.settings.categories.operation).toBe(true);
    const nested = { enabled: true, volume: 50,
      categories: Object.assign(Object.create({ notify: false }),
        { operation: false }) };
    const r2 = decideSoundSettings(nested);
    expect(r2.ok && r2.settings.categories).toEqual(
      { operation: false, ritual: true, notify: true });
  });

  it("ghost/hidden/symbol keys and accessors are named-rejected, getters never invoked", () => {
    let calls = 0;
    const flip = { volume: 50, get enabled() { calls++; return true; } };
    expect(decideSoundSettings(flip)).toEqual(
      { ok: false, reason: "invalid_sound_enabled" });
    const ghost = { enabled: true, volume: 50, price: 1 };
    expect(decideSoundSettings(ghost).ok).toBe(false);
    const hidden: Record<string, unknown> = { enabled: true, volume: 50 };
    Object.defineProperty(hidden, "role",
      { value: "admin", enumerable: false });
    expect(decideSoundSettings(hidden).ok).toBe(false);
    const sym = { enabled: true, volume: 50, [Symbol("x")]: 1 };
    expect(decideSoundSettings(sym).ok).toBe(false);
    const catFlip = { enabled: true, volume: 50, categories: {
      get operation() { calls++; return false; } } };
    expect(decideSoundSettings(catFlip)).toEqual(
      { ok: false, reason: "invalid_sound_categories" });
    expect(calls).toBe(0);
  });

  it("clean producer shape passes unchanged, astral label intact", () => {
    const r = decideSoundSettings({ enabled: true, volume: 65,
      categories: { operation: true, ritual: false, notify: true } });
    expect(r).toEqual({ ok: true, settings: { enabled: true, volume: 65,
      categories: { operation: true, ritual: false, notify: true } } });
    expect(JSON.stringify(r)).not.toContain("�");
  });
});
