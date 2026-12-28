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
// price=null, sellable=0, not deployed.

// Own-face snapshot: only own enumerable data descriptors count;
// inherited/hidden fields read absent (inherited voiceOptIn must
// never impersonate mic consent), accessors never invoked,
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
export type ReactorRingDensity = "basic" | "luxury";
export const REACTOR_RING_TARGET_ID = "cockpit-hologram-brain";
export const REACTOR_RING_HOST_CLASS = "cockpit-body-starmap";

export function planCockpitReactorRing(opts: {
  density?: ReactorRingDensity; motion?: boolean;
  reducedMotion?: boolean; voiceOptIn?: boolean;
} = {}) {
  const snap = ownSnapshot(opts,
    new Set(["density", "motion", "reducedMotion", "voiceOptIn"]));
  if (!snap.ok)
    return { ok: false as const, reason: "invalid_reactor_ring_input", price: null, sellable: 0 as const, purchasable: false as const };
  const density = snap.fields.get("density") ?? "luxury";
  if (density !== "basic" && density !== "luxury")
    return { ok: false as const, reason: "unknown_density", price: null, sellable: 0 as const, purchasable: false as const };
  for (const k of ["motion", "reducedMotion", "voiceOptIn"] as const) {
    const v = snap.fields.get(k);
    if (v !== undefined && typeof v !== "boolean")
      return { ok: false as const, reason: `${k}_must_be_boolean`, price: null, sellable: 0 as const, purchasable: false as const };
  }
  const motion = snap.fields.get("motion") as boolean | undefined;
  const reducedMotion = snap.fields.get("reducedMotion") as boolean | undefined;
  const voiceOptIn = snap.fields.get("voiceOptIn") as boolean | undefined;
  const luxury = density === "luxury";
  const motionEnabled = (motion ?? true) && !(reducedMotion ?? false);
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
      opt_in: voiceOptIn ?? false,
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
      `闲时呼吸 · 声波驱动${voiceOptIn ? "已开" : "默认关用户亲手开"}`,
    price: null, sellable: 0 as const, purchasable: false,
  };
}
