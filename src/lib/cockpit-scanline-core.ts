// Hologram scanline layer （全息扫描线层 2026-12-23, 贾维斯元素）:
// fine horizontal scanlines + a slow sweeping scan band over
// the single-face main interface — the hologram "projected"
// texture. Color follows stage color var, never hardcoded.
// Pure config core. price=null, not deployed.
export function planCockpitScanline(opts: {
  density?: "luxury" | "basic"; motion?: boolean; reducedMotion?: boolean;
} = {}) {
  const density = opts.density ?? "luxury";
  if (density !== "luxury" && density !== "basic")
    return { ok: false as const, reason: "unknown_density", price: null };
  if (opts.motion !== undefined && typeof opts.motion !== "boolean")
    return { ok: false as const, reason: "motion_must_be_boolean", price: null };
  if (opts.reducedMotion !== undefined && typeof opts.reducedMotion !== "boolean")
    return { ok: false as const, reason: "reduced_motion_must_be_boolean", price: null };
  const luxury = density === "luxury";
  const motionEnabled = (opts.motion ?? true) && !(opts.reducedMotion ?? false);
  return {
    ok: true as const,
    layer_name: "scanline" as const,
    target_id: "cockpit-control-room",
    mode: "single_face" as const, side_columns: 0,
    density,
    // Fine lines: gap px between 1px lines, alpha capped low
    // so text stays readable — texture, not a veil.
    line_gap_px: luxury ? 3 : 4,
    line_alpha: luxury ? 0.07 : 0.05,
    // Sweeping band: bright core + soft trail, slow pass,
    // alpha capped anti-strobe; reduced motion = no sweep.
    sweep_enabled: motionEnabled,
    sweep_period_ms: luxury ? 7000 : 9000,
    sweep_band_px: luxury ? 90 : 60,
    sweep_alpha: 0.16,
    sweep_direction: "top_to_bottom" as const,
    // Color source: stage color system var with cyan fallback.
    color_var: "--stage-color",
    color_fallback: "#22d3ee",
    blend: "screen" as const,
    pointer_events: "none" as const,
    z_index: 4, // above backdrop/frame, below button panels
    motion_enabled: motionEnabled,
    solid_fill: false, solid_border: false,
    asset_source: "procedural" as const, external_assets: [] as string[],
    summary_zh: `全息扫描线 · ${luxury ? "奢侈" : "基础"} 间隔${luxury ? 3 : 4}px · 扫带${motionEnabled ? `${luxury ? 7000 : 9000}ms一遍` : "静止"} · 阶段色驱动`,
    price: null, purchasable: false,
  };
}
