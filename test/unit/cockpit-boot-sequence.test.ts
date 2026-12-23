import { describe, expect, it } from "vitest";
import { planCockpitBootSequence } from "../../src/lib/cockpit-boot-sequence-core";

describe("cockpit boot sequence", () => {
  it("eight self-check lines scan in order, stage walk thinking->speaking->standby", () => {
    const r = planCockpitBootSequence({});
    if (!r.ok) throw new Error("expected ok");
    expect(r.line_count).toBe(8);
    expect(r.lines.map((l) => l.id)).toEqual([
      "brain", "bus", "panel", "membership",
      "organs", "glow_brain", "reactor", "language",
    ]);
    const ats = r.lines.map((l) => l.at_ms);
    expect(ats).toEqual([...ats].sort((a, b) => a - b));
    expect(r.total_ms).toBeGreaterThan(ats[ats.length - 1]);
    expect(r.stage_walk.map((s) => s.stage)).toEqual(["thinking", "speaking", "standby"]);
    expect(r.mode).toBe("single_face");
    expect(r.side_columns).toBe(0);
    expect(r.skip_button).toBe(true);
    expect(r.skip_min_px).toBeGreaterThanOrEqual(44);
    expect(r.once_per_session).toBe(true);
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.external_assets).toEqual([]);
  });
  it("basic boots faster, reduced motion instant finished check", () => {
    const lux = planCockpitBootSequence({});
    const bas = planCockpitBootSequence({ density: "basic" });
    if (!lux.ok || !bas.ok) throw new Error("expected ok");
    expect(bas.total_ms).toBeLessThan(lux.total_ms);
    const red = planCockpitBootSequence({ reducedMotion: true });
    if (!red.ok) throw new Error("expected ok");
    expect(red.motion_enabled).toBe(false);
    expect(red.total_ms).toBe(0);
    expect(red.typewriter).toBe(false);
    expect(red.lines.every((l) => l.at_ms === 0)).toBe(true);
    expect(red.greeting_en).toContain("online");
  });
  it("garbage rejected named", () => {
    expect(planCockpitBootSequence({ density: "earth" }).ok).toBe(false);
    expect(planCockpitBootSequence({ motion: "yes" as never }).ok).toBe(false);
    expect(planCockpitBootSequence({ reducedMotion: 1 as never }).ok).toBe(false);
  });
});
