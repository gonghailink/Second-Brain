import { describe, expect, it } from "vitest";
import { planCockpitStageColor } from "../../src/lib/cockpit-stage-color-core";

describe("cockpit stage color", () => {
  it("five stages with jarvis colors, standby cyan default", () => {
    const r = planCockpitStageColor({});
    if (!r.ok) throw new Error("expected ok");
    expect(r.stage_count).toBe(5);
    expect(r.stages.map((s) => [s.id, s.color])).toEqual([
      ["standby", "#22d3ee"], ["listening", "#a5f3fc"],
      ["thinking", "#f59e0b"], ["speaking", "#fbbf24"], ["alert", "#ef4444"],
    ]);
    expect(r.current.id).toBe("standby");
    expect(r.css_vars["--stage-color"]).toBe("#22d3ee");
    expect(r.event_name).toBe("cockpit:stage");
    expect(r.price).toBeNull();
    expect(r.purchasable).toBe(false);
    expect(r.external_assets).toEqual([]);
  });
  it("alert fastest pulse, speaking gold drives glow vars", () => {
    const a = planCockpitStageColor({ stage: "alert" });
    if (!a.ok) throw new Error("expected ok");
    expect(a.current.color).toBe("#ef4444");
    expect(a.alert_overrides).toBe(true);
    const pulses = a.stages.map((s) => s.pulse_ms);
    expect(Math.min(...pulses)).toBe(a.current.pulse_ms);
    const sp = planCockpitStageColor({ stage: "speaking" });
    if (!sp.ok) throw new Error("expected ok");
    expect(sp.css_vars["--stage-glow"]).toContain("#fbbf24");
    expect(sp.transition_ms).toBeGreaterThan(0);
  });
  it("reduced motion stops pulse, garbage rejected", () => {
    const s = planCockpitStageColor({ stage: "thinking", reducedMotion: true });
    if (!s.ok) throw new Error("expected ok");
    expect(s.motion_enabled).toBe(false);
    expect(s.css_vars["--stage-pulse-ms"]).toBe("0ms");
    expect(s.current.color).toBe("#f59e0b"); // color still speaks
    expect(planCockpitStageColor({ stage: "x" as never }).ok).toBe(false);
    expect(planCockpitStageColor({ motion: "yes" as never }).ok).toBe(false);
  });
});
