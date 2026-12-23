// Reactor ring voice-drive （反应环声驱 2026-12-23):
// a segmented reactor ring around the GLOWING BRAIN
// (不用地球，用发光的大脑） that breathes with sound —
// idle slow breath, and when the user opts in, live voice
// amplitude drives ring scale, glow and lit segments like
// Jarvis's reactor. Mic is OFF by default, user-gesture
// only, analysed locally (WebAudio AnalyserNode), never
// recorded, never uploaded. Synthesized cockpit cues also
// pulse the ring via amplitude envelope when sound is on.
// Pure config core; client draws canvas ring around the
// hologram brain host. Reduced motion = still ring.
// price=null, not deployed.
export type ReactorRingDensity = "basic" | "luxury";
export const REACTOR_RING_TARGET_ID = "cockpit-hologram-brain";
export const REACTOR_RING_HOST_CLASS = "cockpit-body-starmap";

export function planCockpitReactorRing(opts: {
  density?: ReactorRingDensity; motion?: boolean;
  reducedMotion?: boolean; voiceOptIn?: boolean;
} = {}) {
  const density = opts.density ?? "luxury";
  if (density !== "basic" && density !== "luxury")
    return { ok: false as const, reason: "unknown_density", price: null };
  for (const k of ["motion", "reducedMotion", "voiceOptIn"] as const)
    if (opts[k] !== undefined && typeof opts[k] !== "boolean")
      return { ok: false as const, reason: `${k}_must_be_boolean`, price: null };
  const luxury = density === "luxury";
  const motionEnabled = (opts.motion ?? true) && !(opts.reducedMotion ?? false);
  return {
    ok: true as const, density,
    layer_name: "reactor_ring" as const,
    target_id: REACTOR_RING_TARGET_ID,
    host_class: REACTOR_RING_HOST_CLASS,
    center: "glowing_brain" as const, // 发光大脑，非地球
    wraps_existing_organ: true,
    solid_fill: false, solid_border: false,
    ring: {
      segments: luxury ? 72 : 36,
      radius_ratio: 0.46, // of host min dimension
      thickness_px: luxury ? 5 : 3,
      gap_deg: luxury ? 1.6 : 2.4,
      colors: ["#22d3ee", "#f59e0b", "#a78bfa"],
      colorful: true,
      rotation_deg_per_s: luxury ? 6 : 3,
      counter_ring: false, // removed with outer ring (helmsman 2026-12-24 02:21)
      visible: false, // both dashed big circles outside brain deleted
    },
    breath: {
      idle: true,
      period_ms: 4200,
      scale_amplitude: luxury ? 0.035 : 0.02,
      glow_amplitude: 0.25,
    },
    voice_drive: {
      // Mic strictly opt-in: default off, explicit user
      // gesture, local analysis only, no record/upload.
      opt_in_default: false,
      opt_in: opts.voiceOptIn ?? false,
      requires_user_gesture: true,
      local_only: true, record: false, upload: false,
      analyser_fft_size: 256,
      smoothing: 0.82,
      amplitude_to_scale: luxury ? 0.16 : 0.1,
      amplitude_to_glow: 0.75,
      amplitude_to_lit_segments: true,
      attack_ms: 60, release_ms: 320,
    },
    cue_drive: {
      // Synthesized cockpit cues pulse ring by envelope
      // when body sound enabled (single source settings).
      source: "cockpit_body_sound" as const,
      envelope_pulse: true,
    },
    motion_enabled: motionEnabled,
    asset_source: "procedural" as const,
    external_assets: [] as string[],
    summary_zh:
      `声驱 · 大脑外虚线大圆已删 · ` +
      `闲时呼吸 · 声波驱动${opts.voiceOptIn ? "已开" : "默认关用户亲手开"}`,
    price: null, purchasable: false,
  };
}
