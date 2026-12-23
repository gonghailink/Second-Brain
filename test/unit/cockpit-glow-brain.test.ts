import { describe, expect, it } from "vitest";
import { planCockpitGlowBrain } from "../../src/lib/cockpit-glow-brain-core";

describe("cockpit glow brain center", () => {
  it("dead-center glowing brain, no earth", () => {
    const p = planCockpitGlowBrain({});
    expect(p.ok).toBe(true);
    if (!p.ok) return;
    expect(p.price).toBeNull();
    expect(p.center).toMatchObject({ x: 0.5, y: 0.5, kind: "glowing_brain", earth: false });
    expect(p.brain.hemispheres).toBe(2);
    expect(p.neuron_count).toBe(96);
    expect(p.synapse_count).toBeGreaterThan(50);
    expect(p.brain.breathing.scale_amp).toBeGreaterThan(0);
  });
  it("neurons split hemispheres inside brain bounds, synapses valid", () => {
    const p = planCockpitGlowBrain({ density: "basic" });
    if (!p.ok) throw new Error("plan failed");
    expect(p.neuron_count).toBe(42);
    expect(p.neurons.some((n) => n.hemi === "left")).toBe(true);
    expect(p.neurons.some((n) => n.hemi === "right")).toBe(true);
    for (const n of p.neurons) {
      expect(n.x).toBeGreaterThan(0.15); expect(n.x).toBeLessThan(0.85);
      expect(n.y).toBeGreaterThan(0.2); expect(n.y).toBeLessThan(0.8);
    }
    for (const s of p.synapses) {
      expect(s.from).not.toBe(s.to);
      expect(s.from).toBeLessThan(p.neuron_count);
      expect(s.to).toBeLessThan(p.neuron_count);
    }
  });
  it("reduced motion still brain, breathing amp zero", () => {
    const p = planCockpitGlowBrain({ reducedMotion: true });
    if (!p.ok) throw new Error("plan failed");
    expect(p.motion).toBe(false);
    expect(p.brain.breathing.scale_amp).toBe(0);
    expect(p.brain.breathing.glow_amp).toBe(0);
  });
  it("fresnel rim: grazing edge brightest, center zero, monotonic curve", () => {
    const p = planCockpitGlowBrain({});
    if (!p.ok) throw new Error("plan failed");
    const f = p.brain.fresnel;
    expect(f.model).toBe("fresnel_rim");
    expect(f.exponent).toBeGreaterThanOrEqual(2);
    expect(f.intensity).toBeGreaterThan(0);
    expect(f.curve).toHaveLength(9);
    expect(f.curve[0].factor).toBe(0);
    expect(f.curve[8].factor).toBe(1);
    for (let i = 1; i < f.curve.length; i++)
      expect(f.curve[i].factor).toBeGreaterThanOrEqual(f.curve[i - 1].factor);
    const b = planCockpitGlowBrain({ density: "basic" });
    if (!b.ok) throw new Error("plan failed");
    expect(b.brain.fresnel.layers).toBeLessThan(f.layers);
  });
  it("10500-particle brain coordinates form the shape, no earth", () => {
    const p = planCockpitGlowBrain({});
    if (!p.ok) throw new Error("plan failed");
    expect(p.particle_count).toBe(10500);
    expect(p.particles).toHaveLength(10500);
    expect(p.particle_spec).toMatchObject({ model: "particle_brain", earth: false });
    // particles are the subject, never a washed-out light ball
    expect(p.particle_spec.render.subject).toBe("particles");
    expect(p.particle_spec.render.light_ball).toBe(false);
    // AI brain asset installed, base removed, auto-twinkle
    expect(p.particle_spec.asset).toMatchObject({
      license: "CC0-1.0", attribution_required: false,
      base_removed: true, pedestal: false,
    });
    expect(p.particle_spec.asset.sampled_points).toBeGreaterThanOrEqual(3000);
    // anatomical asset: no pedestal exists to drop; mesh
    // silhouette + auto-rotation replace the ellipse outline
    expect(p.particle_spec.asset.source).toBe("mint_anatomical_human_brain");
    expect(p.particle_spec.asset.mesh_vertices).toBeGreaterThanOrEqual(2000);
    expect(p.particle_spec.asset.mesh_triangles).toBeGreaterThanOrEqual(4000);
    // dense + bright formed shape, interpolated unique fill
    expect(p.particle_spec.density).toMatchObject({
      interpolated_surface: true, unique_fill: true,
      luxury_particles: 10500, true_star_diameter: true,
    });
    expect(p.particle_spec.density.desktop_alpha_floor).toBeGreaterThanOrEqual(0.4);
    expect(p.particle_spec.density.mobile_alpha_floor).toBeGreaterThanOrEqual(0.3);
    // side profile facing reference, never front twin arcs
    expect(p.particle_spec.orientation).toMatchObject({
      view: "side_profile", reference: "cockpit_main_screen",
      facing: "frontal_left", horizontal_axis: "neg_z_front_back",
      vertical_axis: "y", depth_axis: "x_left_right",
      front_view: false, cerebellum_side: "right",
      outline: "mesh_silhouette",
    });
    expect(p.particle_spec.orientation.rotation).toMatchObject({
      auto: true, axis: "yaw", full_turn: true,
      start: "side_profile_frontal_left",
      reduced_motion_static: true,
    });
    expect(p.particle_spec.orientation.rotation.period_ms).toBeGreaterThanOrEqual(12000);
    expect(p.particle_spec.orientation.mesh.vertex_count).toBe(p.particle_spec.asset.mesh_vertices);
    expect(p.particle_spec.orientation.mesh.triangle_count).toBe(p.particle_spec.asset.mesh_triangles);
    expect(p.particle_spec.orientation.mesh.vertices_b64.length).toBeGreaterThan(10000);
    expect(p.particle_spec.orientation.mesh.indices_b64.length).toBeGreaterThan(10000);
    // cerebellum particles (z back) project to the right
    const cereb = p.particles.filter((q) => q.region === "cerebellum");
    expect(cereb.length).toBeGreaterThan(0);
    expect(cereb.every((q) => -q.z > 0)).toBe(true);
    expect(p.particle_spec.render.desktop.exposure.particle_alpha_floor).toBeGreaterThanOrEqual(0.4);
    expect(p.particle_spec.render.mobile.exposure.particle_alpha_floor).toBeGreaterThanOrEqual(0.3);
    const uniq = new Set(p.particles.map((q) => q.x + "," + q.y));
    expect(uniq.size).toBeGreaterThan(9000);
    expect(p.particle_spec.asset.auto_twinkle).toMatchObject({
      auto: true, mode: "breathing", per_particle_phase: true,
    });
    // brainstem tip is the lowest point (no base slab);
    // vertical span recalibrated so on-screen size is kept
    expect(Math.max(...p.particles.map((q) => q.y))).toBeLessThan(0.95);
    expect(p.particle_spec.render.vertical_span_factor).toBeLessThan(1);
    expect(p.particle_spec.render.halo_alpha_cap).toBeLessThanOrEqual(0.1);
    expect(p.particle_spec.render.fresnel_alpha_cap).toBeLessThanOrEqual(0.2);
    // glow capped, exposure down; brain ~49% reveals title
    expect(p.particle_spec.render.particle_alpha_cap).toBeLessThanOrEqual(0.85);
    expect(p.particle_spec.render.exposure_cap).toBeLessThanOrEqual(0.85);
    expect(p.particle_spec.render.frame_width_ratio).toBeGreaterThanOrEqual(0.45);
    expect(p.particle_spec.render.frame_width_ratio).toBeLessThanOrEqual(0.52);
    expect(p.particle_spec.render.frame_height_ratio).toBeLessThanOrEqual(0.52);
    expect(p.particle_spec.render.frame_center_y).toBeGreaterThan(0.5);
    expect(p.particle_spec.render.title_clear).toBe(true);
    expect(p.particle_spec.render.particle_size_scale).toBeGreaterThanOrEqual(2);
    // mobile mount: particle brain center-frame on portrait
    const mob = p.particle_spec.render.mobile;
    expect(mob.mounted).toBe(true);
    expect(mob.center_glow).toBe(true);
    expect(mob.max_width_px).toBeGreaterThanOrEqual(390);
    expect(mob.frame_width_ratio).toBeGreaterThanOrEqual(0.66);
    expect(mob.frame_width_ratio).toBeLessThanOrEqual(0.74);
    expect(mob.frame_height_width_ratio).toBeGreaterThanOrEqual(0.53);
    expect(mob.frame_height_width_ratio).toBeLessThanOrEqual(0.61);
    expect(mob.frame_center_y).toBeGreaterThanOrEqual(0.36);
    expect(mob.frame_center_y).toBeLessThanOrEqual(0.42);
    // mobile exposure: no washout, no overlap (390x844 frame
    // bottom clears glass columns at bottom:188, top clears
    // title/search band)
    expect(mob.no_washout).toBe(true);
    expect(mob.clear_of_title).toBe(true);
    expect(mob.clear_of_columns).toBe(true);
    expect(mob.clear_of_buttons).toBe(true);
    expect(mob.exposure.exposure_cap).toBeLessThanOrEqual(0.7);
    expect(mob.exposure.halo_alpha_cap).toBeLessThanOrEqual(0.05);
    expect(mob.exposure.fresnel_alpha_cap).toBeLessThanOrEqual(0.12);
    expect(mob.exposure.particle_alpha_cap).toBeLessThanOrEqual(0.75);
    expect(mob.exposure.particle_alpha_floor).toBeGreaterThanOrEqual(0.45);
    expect(mob.contrast_scrim).toMatchObject({ mobile_only: true, dark: true });
    expect(mob.contrast_scrim.alpha_cap).toBeLessThanOrEqual(0.4);
    expect(mob.exposure.white_core_alpha).toBeLessThanOrEqual(0.6);
    // mobile star points: round capped stars, no light ball
    expect(mob.star_points).toMatchObject({ shape: "circle", square: false, light_ball: false, shadow_blur_px: 0 });
    expect(mob.star_points.max_diameter_px).toBeLessThanOrEqual(3.0);
    expect(mob.star_points.core_max_diameter_px).toBeLessThanOrEqual(1.5);
    expect(mob.star_points.outline_alpha_cap).toBeLessThanOrEqual(0.32);
    expect(mob.star_points.rim_alpha_cap).toBeLessThanOrEqual(0.4);
    expect(mob.exposure.hemisphere_fill_alpha).toBe(0);
    expect(mob.exposure.particle_size_scale).toBeLessThanOrEqual(1.8);
    const bh = 390 * mob.frame_height_width_ratio;
    const cy = 844 * mob.frame_center_y;
    expect(cy + bh * 0.68).toBeLessThan(844 - 188);
    expect(cy - bh * 0.46).toBeGreaterThan(190);
    // desktop mount: particle brain dead-center in frame
    const desk = p.particle_spec.render.desktop;
    expect(desk.mounted).toBe(true);
    expect(desk.center_glow).toBe(true);
    expect(desk.min_width_px).toBeGreaterThan(mob.max_width_px);
    expect(desk.frame_center_x).toBe(0.5);
    expect(desk.frame_width_ratio).toBeGreaterThanOrEqual(0.44);
    expect(desk.frame_width_ratio).toBeLessThanOrEqual(0.52);
    expect(desk.frame_height_ratio).toBeGreaterThanOrEqual(0.54);
    expect(desk.frame_height_ratio).toBeLessThanOrEqual(0.62);
    expect(desk.profile_aspect).toMatchObject({ narrowed: true, desktop_only: true });
    expect(desk.profile_aspect.width_height_max).toBeLessThanOrEqual(1.1);
    // 1600x1000 real span: narrower than old 585px wide blob
    const bwD = Math.min(1600 * desk.frame_width_ratio, 1000 * desk.profile_aspect.frame_width_cap_h);
    const bhD = Math.min(1000 * desk.frame_height_ratio, 1600 * 0.52);
    const zSpan = Math.max(...p.particles.map((q) => q.z)) - Math.min(...p.particles.map((q) => q.z));
    const ySpan = Math.max(...p.particles.map((q) => q.y)) - Math.min(...p.particles.map((q) => q.y));
    const spanW = zSpan * bwD * p.particle_spec.orientation.horizontal_scale * 1.3;
    const spanH = ySpan * bhD * 1.3;
    expect(spanW).toBeLessThan(520);
    expect(spanW / spanH).toBeLessThanOrEqual(desk.profile_aspect.width_height_max);
    expect(desk.frame_center_y).toBeGreaterThanOrEqual(0.5);
    expect(desk.frame_center_y).toBeLessThanOrEqual(0.54);
    // shrink to 49% + reveal bottom row: real particle extent
    const ext = p.particle_spec.render.frame_extent;
    expect(ext).toMatchObject({ scale: 0.49, bottom_clear: true });
    expect(ext.span_factor).toBeLessThanOrEqual(1.3);
    expect(ext.bottom_edge_max_ratio).toBeLessThanOrEqual(0.82);
    const maxDy = Math.max(...p.particles.map((q) => q.y - 0.5));
    const maxDx = Math.max(...p.particles.map((q) => Math.abs(q.x - 0.5)));
    const bottomEdge = desk.frame_center_y + maxDy * desk.frame_height_ratio * p.particle_spec.render.vertical_span_factor;
    expect(bottomEdge).toBeLessThanOrEqual(ext.bottom_edge_max_ratio);
    expect(2 * maxDx * desk.frame_width_ratio * ext.span_factor).toBeLessThanOrEqual(0.52);
    // desktop star points: round capped stars, no light ball
    expect(desk.star_points).toMatchObject({ shape: "circle", square: false, light_ball: false, shadow_blur_px: 0 });
    expect(desk.star_points.max_diameter_px).toBeLessThanOrEqual(3.2);
    expect(desk.star_points.core_max_diameter_px).toBeLessThanOrEqual(1.6);
    expect(desk.star_points.outline_alpha_cap).toBeLessThanOrEqual(0.3);
    expect(desk.star_points.rim_alpha_cap).toBeLessThanOrEqual(0.36);
    expect(desk.exposure.hemisphere_fill_alpha).toBe(0);
    expect(desk.exposure.particle_size_scale).toBeLessThanOrEqual(1.7);
    expect(desk.exposure.particle_alpha_cap).toBeLessThanOrEqual(0.62);
    expect(desk.exposure.white_core_alpha).toBeLessThanOrEqual(0.5);
    const regions = new Set(p.particles.map((q) => q.region));
    expect(regions).toEqual(new Set(["cerebrum", "cerebellum", "brainstem"]));
    for (const q of p.particles) {
      expect(q.x).toBeGreaterThan(0.05); expect(q.x).toBeLessThan(0.95);
      expect(q.y).toBeGreaterThan(0.05); expect(q.y).toBeLessThan(0.95);
      expect(q.z).toBeGreaterThanOrEqual(-1.1); expect(q.z).toBeLessThanOrEqual(1.1);
      if (q.region === "cerebrum")
        expect(Math.abs(q.x - 0.5)).toBeGreaterThanOrEqual(0.0139);
    }
    const left = p.particles.filter((q) => q.x < 0.5).length;
    expect(left).toBeGreaterThan(4200); expect(left).toBeLessThan(6300);
    const b = planCockpitGlowBrain({ density: "basic" });
    if (!b.ok) throw new Error("plan failed");
    expect(b.particle_count).toBe(4200);
    // deterministic: same seed, same coordinates
    const p2 = planCockpitGlowBrain({});
    if (!p2.ok) throw new Error("plan failed");
    expect(p2.particles[0]).toEqual(p.particles[0]);
    expect(p2.particles[10499]).toEqual(p.particles[10499]);
  });
  it("neural relation lines visible in frame, fallback guaranteed", () => {
    const p = planCockpitGlowBrain({});
    if (!p.ok) throw new Error("plan failed");
    const nl = p.particle_spec.render.neural_links;
    expect(nl.visible_in_frame).toBe(true);
    expect(p.synapse_count).toBeGreaterThanOrEqual(nl.min_synapse_count);
    expect(nl.alpha_floor).toBeGreaterThanOrEqual(0.3);
    expect(nl.alpha_cap).toBeLessThanOrEqual(0.8);
    expect(nl.line_width_px).toBeGreaterThanOrEqual(1.2);
    expect(nl.additive).toBe(true);
    expect(nl.first_frame_static).toBe(true);
    expect(nl.fallback_on_config_failure).toBe(true);
    expect(p.particle_spec.render.desktop.exposure.synapse_alpha_scale).toBeGreaterThanOrEqual(0.9);
    expect(p.particle_spec.render.mobile.exposure.synapse_alpha_scale).toBeGreaterThanOrEqual(0.6);
  });
  it("gentle twinkle rhythm, no dazzle swing or fast pulse", () => {
    const p = planCockpitGlowBrain({});
    if (!p.ok) throw new Error("plan failed");
    const tw = p.particle_spec.asset.auto_twinkle;
    expect(tw.rhythm).toMatchObject({ gentle: true, dazzle: false });
    expect(tw.rhythm.particle_cycle_ms).toBeGreaterThanOrEqual(4000);
    expect(tw.rhythm.particle_freq_hz).toBeLessThanOrEqual(0.25);
    // swing floor/peak stays within 1.6x, never old 10x
    const lo = tw.rhythm.particle_center - tw.rhythm.particle_amp;
    const hi = tw.rhythm.particle_center + tw.rhythm.particle_amp;
    expect(hi / lo).toBeLessThanOrEqual(tw.rhythm.swing_ratio_cap);
    expect(tw.alpha_floor_ratio).toBeGreaterThanOrEqual(0.6);
    expect(tw.rhythm.neuron_amp).toBeLessThanOrEqual(0.18);
    expect(tw.rhythm.pulse_alpha_cap).toBeLessThanOrEqual(0.6);
    expect(p.brain.breathing.glow_amp).toBeLessThanOrEqual(0.1);
    for (const s of p.synapses)
      expect(s.pulse_speed).toBeLessThanOrEqual(tw.rhythm.pulse_speed_max);
  });
  it("gyri texture: curvature fold per particle, crest/groove contrast", () => {
    const p = planCockpitGlowBrain({});
    if (!p.ok) throw new Error("plan failed");
    const gy = p.particle_spec.render.gyri;
    expect(gy).toMatchObject({
      texture: "curvature_shading", source: "knn12_radius_residual",
      white_core_crest_only: true, sulcus_visible: true,
    });
    expect(gy.crest_alpha_boost).toBeGreaterThanOrEqual(1.25);
    expect(gy.sulcus_alpha_dim).toBeLessThanOrEqual(0.65);
    expect(gy.sulcus_alpha_dim).toBeGreaterThanOrEqual(0.45);
    expect(gy.alpha_contrast_ratio).toBeGreaterThanOrEqual(2);
    expect(gy.crest_alpha_boost / gy.sulcus_alpha_dim)
      .toBeCloseTo(gy.alpha_contrast_ratio, 1);
    // real fold spread on the asset, not a flat field
    const folds = p.particles.map((q) => q.fold);
    for (const f of folds) { expect(f).toBeGreaterThanOrEqual(-1); expect(f).toBeLessThanOrEqual(1); }
    const crest = folds.filter((f) => f >= gy.white_core_fold_min).length;
    const groove = folds.filter((f) => f <= -0.35).length;
    expect(crest).toBeGreaterThan(800);
    expect(groove).toBeGreaterThan(800);
    const meanAbs = folds.reduce((a, f) => a + Math.abs(f), 0) / folds.length;
    expect(meanAbs).toBeGreaterThan(0.25);
    // deterministic fold, basic density too
    const b = planCockpitGlowBrain({ density: "basic" });
    if (!b.ok) throw new Error("plan failed");
    expect(b.particles[0].fold).toBe(p.particles[0].fold);
  });
  it("tamper inputs rejected named", () => {
    expect(planCockpitGlowBrain({ density: "earth" as never }))
      .toMatchObject({ ok: false, reason: "unknown_density", price: null });
    expect(planCockpitGlowBrain({ motion: "yes" as never }))
      .toMatchObject({ ok: false, reason: "motion_must_be_boolean" });
  });
});
