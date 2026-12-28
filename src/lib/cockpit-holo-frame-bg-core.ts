// Hologram background + border （背景边框全息 2026-12-23):
// the whole screen itself is the hologram — floating colorful
// nebula background layers drifting at different depths, and a
// glowing border frame with corner brackets, breathing glow and
// light travelling the perimeter. No solid fill, no solid
// border: projected light only. Pure config. price=null.

// Own-face snapshot: only own enumerable data descriptors count;
// inherited/hidden fields read absent, accessors never invoked,
// ghost/hidden/symbol keys reject the whole input.
type OwnSnap = { ok: true; fields: Map<string, unknown> } | { ok: false };
function ownSnapshot(input: unknown, allowed: ReadonlySet<string>): OwnSnap {
  if (typeof input !== "object" || input === null || Array.isArray(input))
    return { ok: false };
  const fields = new Map<string, unknown>();
  for (const k of Reflect.ownKeys(input)) {
    if (typeof k !== "string" || !allowed.has(k)) return { ok: false };
    const d = Object.getOwnPropertyDescriptor(input, k);
    if (!d || !d.enumerable || !("value" in d)) return { ok: false };
    fields.set(k, d.value);
  }
  return { ok: true, fields };
}

export function planCockpitHoloFrameBg(opts: {
  density?: "luxury" | "basic"; motion?: boolean; reducedMotion?: boolean;
} = {}) {
  const snap = ownSnapshot(opts,
    new Set(["density", "motion", "reducedMotion"]));
  if (!snap.ok)
    return { ok: false as const, reason: "invalid_holo_frame_bg_input", price: null };
  const density = snap.fields.get("density") ?? "luxury";
  if (density !== "luxury" && density !== "basic")
    return { ok: false as const, reason: "unknown_density", price: null };
  const motion = snap.fields.get("motion");
  if (motion !== undefined && typeof motion !== "boolean")
    return { ok: false as const, reason: "motion_must_be_boolean", price: null };
  const reducedMotion = snap.fields.get("reducedMotion");
  if (reducedMotion !== undefined && typeof reducedMotion !== "boolean")
    return { ok: false as const, reason: "reduced_motion_must_be_boolean", price: null };
  const luxury = density === "luxury";
  const motionEnabled = ((motion as boolean | undefined) ?? true) &&
    !((reducedMotion as boolean | undefined) ?? false);
  return {
    ok: true as const,
    layer_name: "holo_frame_bg" as const,
    target_id: "cockpit-control-room",
    mode: "single_face" as const, side_columns: 0,
    density,
    // Background: floating nebula layers, colorful palette,
    // each layer drifts at its own depth (parallax float),
    // screen-blended projected light over deep space.
    background: {
      holographic: true as const,
      nebula_layers: luxury ? 6 : 4,
      palette: ["#06b6d4", "#8b5cf6", "#d946ef", "#10b981", "#6366f1", "#0ea5e9"],
      colorful: true as const, monochrome: false as const,
      // Deep-space exposure: 6 screen-blended layers at 0.3
      // with a plateau gradient stacked to a pale cyan-yellow
      // wash (side-profile reshot 2026-12-24). Cap per-layer
      // alpha at deep-space level; color stays, wash goes.
      visible_alpha: luxury ? 0.06 : 0.05,
      exposure: { deep_space: true as const, washed_white: false as const,
        stacked_alpha_cap: 0.3, falloff_stop: 0.3 },
      float_amplitude_px: luxury ? 26 : 14,
      float_period_ms: luxury ? 9000 : 12000,
      depth_parallax: true as const,
      grid: { enabled: true as const, gap_px: luxury ? 120 : 144, alpha: 0.025, perspective: true as const }, // grid lightened
      vignette: true as const,
      // Bottom-row exposure cap: screen-blended nebula layers
      // stack to a white band behind the bottom button row;
      // fade the wash out across the bottom zone so buttons
      // sit on deep space, never on washed-out white.
      bottom_row_exposure: {
        zone_px: 110, alpha_cap: 0.3, fade: true as const,
        white_band: false as const,
      },
      solid_fill: false as const,
    },
    // Border: glowing hologram frame — rounded glow rim,
    // corner brackets, breathing glow, perimeter light run.
    border: {
      holographic: true as const,
      inset_px: 4, // uniform breathing gap to corner boxes
      radius_px: luxury ? 22 : 16,
      rim_width_px: luxury ? 3.5 : 3,
      multicolor: true as const,
      glow_px: luxury ? 42 : 28,
      glow_passes: 3,
      corner_brackets: true as const,
      bracket_len_px: luxury ? 54 : 38,
      bracket_width_px: luxury ? 4.5 : 3.5,
      breathing: motionEnabled,
      breathing_period_ms: 4200,
      perimeter_light: motionEnabled,
      perimeter_period_ms: luxury ? 8000 : 11000,
      perimeter_alpha: 0.95,
      perimeter_radius_px: luxury ? 110 : 80,
      comet_trail_px: luxury ? 420 : 260,
      visible_in_frame: true as const,
      solid_border: false as const,
    },
    color_var: "--stage-color",
    color_fallback: "#22d3ee",
    blend: "screen" as const,
    pointer_events: "none" as const,
    z_index: 0, // border line bottom layer (掌舵人令): above nebula by DOM order, below panels/brain/buttons
    motion_enabled: motionEnabled,
    // Mount guarantee: patrol glow must be in frame even if
    // the config call fails (401/429/network) — client mounts
    // a mirrored fallback and paints a static first frame
    // synchronously, never waiting on rAF alone.
    mount: {
      fallback_on_config_failure: true as const,
      first_frame_static: true as const,
      patrol_in_frame: true as const,
    },
    solid_fill: false, solid_border: false,
    asset_source: "procedural" as const, external_assets: [] as string[],
    summary_zh: `背景边框全息 · ${luxury ? "奢侈" : "基础"} ${luxury ? 6 : 4}层浮动多彩星云 · 辉光边框角括号呼吸巡光 · 整屏投影`,
    price: null, purchasable: false,
  };
}
