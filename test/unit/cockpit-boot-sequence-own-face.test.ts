import { describe, expect, it } from "vitest";
import { planCockpitBootSequence } from "../../src/lib/cockpit-boot-sequence-core";

describe("cockpit boot sequence own face", () => {
  it("inherited motion/reducedMotion/density do not impersonate declared settings", () => {
    // Inherited reducedMotion + basic density used to kill the
    // animation and downgrade the facade with nobody declaring it.
    const inherited = Object.create({ motion: false, reducedMotion: true, density: "basic" });
    const r = planCockpitBootSequence(inherited);
    if (!r.ok) throw new Error("expected ok");
    expect(r.density).toBe("luxury");
    expect(r.motion_enabled).toBe(true);
    expect(r.total_ms).toBeGreaterThan(0);
    expect(r.scan_sweeps).toBe(3);
    // Hidden declared fields read absent, not as settings.
    const hidden: Record<string, unknown> = {};
    Object.defineProperty(hidden, "reducedMotion", { value: true, enumerable: false });
    const h = planCockpitBootSequence(hidden as never);
    // Hidden key is a ghost shape: named rejection, never applied.
    expect(h.ok).toBe(false);
  });

  it("ghost/hidden/symbol/accessor/null/array named-rejected, getter never invoked", () => {
    expect(planCockpitBootSequence({ sellable: 1 } as never))
      .toMatchObject({ ok: false, reason: "invalid_boot_sequence_input" });
    expect(planCockpitBootSequence({ [Symbol("x")]: 1 } as never).ok).toBe(false);
    expect(planCockpitBootSequence(null as never))
      .toMatchObject({ ok: false, reason: "invalid_boot_sequence_input" });
    expect(planCockpitBootSequence([] as never).ok).toBe(false);
    let calls = 0;
    const accessor: Record<string, unknown> = {};
    Object.defineProperty(accessor, "reducedMotion", {
      enumerable: true,
      get() { calls += 1; return calls % 2 === 1; },
    });
    expect(planCockpitBootSequence(accessor as never))
      .toMatchObject({ ok: false, reason: "reduced_motion_must_be_boolean" });
    const densityAccessor: Record<string, unknown> = {};
    Object.defineProperty(densityAccessor, "density", {
      enumerable: true,
      get() { calls += 1; return "basic"; },
    });
    expect(planCockpitBootSequence(densityAccessor as never))
      .toMatchObject({ ok: false, reason: "unknown_density" });
    expect(calls).toBe(0);
  });

  it("clean producer shape unchanged, present-undefined stays absent", () => {
    // batch10 caller passes motion/reducedMotion possibly undefined.
    const r = planCockpitBootSequence({
      density: "luxury", motion: undefined, reducedMotion: undefined,
    });
    if (!r.ok) throw new Error("expected ok");
    expect(r.line_count).toBe(8);
    expect(r.motion_enabled).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    const red = planCockpitBootSequence({ density: "basic", reducedMotion: true });
    if (!red.ok) throw new Error("expected ok");
    expect(red.density).toBe("basic");
    expect(red.motion_enabled).toBe(false);
    expect(red.total_ms).toBe(0);
    // Astral density named-rejected, no U+FFFD anywhere.
    const bad = planCockpitBootSequence({ density: "luxury\u{1F600}" });
    expect(bad).toMatchObject({ ok: false, reason: "unknown_density" });
    expect(JSON.stringify(r)).not.toContain("\uFFFD");
  });
});
