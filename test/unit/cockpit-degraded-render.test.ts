import { describe, expect, it } from "vitest";
import {
  DEGRADED_VISUAL_METHODS,
  isDegradedVisualMethod,
  planCockpitDegradedRender,
} from "../../src/lib/cockpit-degraded-render-core";
import { handleDegradedCockpitApi } from "../../src/lib/cockpit-ui-api-core";
import { MOUNT_LAYERS } from "../../src/lib/cockpit-mount-guard-core";
import { planCockpitGlowBrain } from "../../src/lib/cockpit-glow-brain-core";

const backends = {
  "membership-switch": {
    cockpit_glow_brain: async () =>
      planCockpitGlowBrain({
        density: "luxury" as never,
        motion: true as never,
        reducedMotion: false as never,
      }),
    place_order: async () => ({ ok: true, secret: "never" }),
  },
};

function call(method: string, origin = "https://x.test") {
  return new Request("https://x.test/cockpit/api/call", {
    method: "POST",
    headers: { "content-type": "application/json", origin },
    body: JSON.stringify({
      column: "membership-switch",
      method,
      args: ["luxury", true, false],
    }),
  });
}

describe("401 degraded rendering", () => {
  it("particle brain + colorful in frame without session", async () => {
    const url = new URL("https://x.test/cockpit/api/call");
    const res = await handleDegradedCockpitApi(
      call("cockpit_glow_brain"), url, backends);
    expect(res?.status).toBe(200);
    const j = (await res!.json()) as Record<string, any>;
    expect(j.degraded).toBe(true);
    expect(j.session).toBe("none");
    expect(j.price).toBeNull();
    expect(j.center.kind).toBe("glowing_brain");
    expect(j.center.earth).toBe(false);
    expect(j.particle_count).toBeGreaterThanOrEqual(1000);
    expect(j.particles.length).toBe(j.particle_count);
  });

  it("data/state methods never degrade", async () => {
    const url = new URL("https://x.test/cockpit/api/call");
    expect(await handleDegradedCockpitApi(
      call("place_order"), url, backends)).toBeNull();
    expect(isDegradedVisualMethod("membership-switch", "place_order"))
      .toBe(false);
    expect(isDegradedVisualMethod("erp", "cockpit_glow_brain"))
      .toBe(false);
  });

  it("cross-origin and descriptor honesty", async () => {
    const url = new URL("https://x.test/cockpit/api/call");
    expect(await handleDegradedCockpitApi(
      call("cockpit_glow_brain", "https://evil.test"), url, backends))
      .toBeNull();
    const plan = planCockpitDegradedRender();
    expect(plan.particle_brain_in_frame).toBe(true);
    expect(plan.colorful_in_frame).toBe(true);
    expect(plan.data_methods_degraded).toBe(false);
    expect(plan.method_count).toBe(DEGRADED_VISUAL_METHODS.length);
    expect(DEGRADED_VISUAL_METHODS).toContain("cockpit_body_backdrop");
    expect(plan.visual_401_zero).toBe(true);
  });

  it("401 zero: every visual layer degrades, data stays 401", async () => {
    // Mount-guard registry is the layer truth: no layer method
    // may 401 for a sessionless visitor.
    for (const l of MOUNT_LAYERS) {
      if (!l.method) continue;
      expect(isDegradedVisualMethod("membership-switch", l.method),
        l.layer).toBe(true);
    }
    for (const m of ["cockpit_holo_frame_bg", "cockpit_fps_guard",
      "cockpit_first_screen_hierarchy", "cockpit_mount_guard",
      "cockpit_endpoint_guard", "cockpit_opening_ceremony",
      "cockpit_evolution_interface", "cockpit_left_column",
      "cockpit_right_market"]) {
      expect(isDegradedVisualMethod("membership-switch", m), m).toBe(true);
    }
    for (const m of ["place_order", "my_orders", "account_record",
      "theme_skin_select", "sound_design_set", "lightup_moment_seen",
      "cockpit_knowledge_search", "export_my_data"]) {
      expect(isDegradedVisualMethod("membership-switch", m), m).toBe(false);
    }
    expect(new Set(DEGRADED_VISUAL_METHODS).size)
      .toBe(DEGRADED_VISUAL_METHODS.length);
  });
});
