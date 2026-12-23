// Waveform bars (声波波形条 2026-12-23): 16 frequency
// bars beside the reactor ring, Jarvis-style. Idle gentle
// sine wave; sound cues / amplitude events drive bar
// heights with peak-hold falloff. No mic of its own (the
// reactor ring owns the opt-in mic), no record/upload.
// Stage color tints bars. Reduced motion = still bars.
// price=null, not deployed.
export type WaveformBarsDensity = "basic" | "luxury";
export const WAVEFORM_BARS_TARGET_ID = "cockpit-hologram-brain";
export const WAVEFORM_BAR_COUNT = 16;

export function planCockpitWaveformBars(opts: {
  density?: WaveformBarsDensity; motion?: boolean;
  reducedMotion?: boolean;
} = {}) {
  const density = opts.density ?? "luxury";
  if (density !== "basic" && density !== "luxury")
    return { ok: false as const, reason: "unknown_density", price: null };
  for (const k of ["motion", "reducedMotion"] as const)
    if (opts[k] !== undefined && typeof opts[k] !== "boolean")
      return { ok: false as const, reason: `${k}_must_be_boolean`, price: null };
  const luxury = density === "luxury";
  const motionEnabled = (opts.motion ?? true) && !(opts.reducedMotion ?? false);
  // Log-spaced frequency bands 80Hz..8kHz across 16 bars.
  const bands = Array.from({ length: WAVEFORM_BAR_COUNT }, (_, i) => {
    const lo = Math.round(80 * Math.pow(100, i / WAVEFORM_BAR_COUNT));
    const hi = Math.round(80 * Math.pow(100, (i + 1) / WAVEFORM_BAR_COUNT));
    return { index: i, lo_hz: lo, hi_hz: hi };
  });
  return {
    ok: true as const, density,
    layer_name: "waveform_bars" as const,
    target_id: WAVEFORM_BARS_TARGET_ID,
    beside: "reactor_ring" as const,
    center: "glowing_brain" as const,
    solid_fill: false, solid_border: false,
    bars: {
      count: WAVEFORM_BAR_COUNT,
      bands,
      width_px: luxury ? 5 : 4,
      gap_px: luxury ? 4 : 3,
      max_height_px: luxury ? 56 : 40,
      min_height_px: 3,
      rounded: true,
      mirror: true, // bars grow up+down from center line
      colors: ["#22d3ee", "#a78bfa", "#f59e0b"],
      colorful: true,
      stage_color_tint: true,
    },
    drive: {
      idle_wave: true,
      idle_period_ms: 2400,
      idle_amplitude: 0.18,
      cue_event: "cockpit-sound-cue" as const,
      amplitude_event: "cockpit:amplitude" as const,
      own_mic: false, // reactor ring owns opt-in mic
      record: false, upload: false,
      attack_ms: 40, release_ms: 280,
      peak_hold_ms: luxury ? 420 : 300,
      peak_fall_per_s: 0.9,
    },
    motion_enabled: motionEnabled,
    asset_source: "procedural" as const,
    external_assets: [] as string[],
    summary_zh: `声波波形条 · 反应环旁16柱 · 闲时波浪 · 声驱峰值保持`,
    price: null, purchasable: false,
  };
}
