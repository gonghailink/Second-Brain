// Holo interact （全息要有全息的样子和互动 2026-12-23):
// the starmap stops being a flat picture — three depth
// layers parallax against pointer/touch, the whole hologram
// floats (levitation bob + soft shadow), drag ROTATES it in
// 3D (yaw/pitch, spring back on release) while the existing
// starmap organ still pans/zooms/tap-lights underneath
// (single source, no duplicate organ), and a colorful glow
// halo (cyan/gold/violet, 绚丽多彩） breathes behind it.
// Pure config core; client wraps the body-starmap host.
// Reduced motion = still hologram, touch still works.
// price=null, not deployed.
export type HoloInteractDensity = "basic" | "luxury";
export const HOLO_INTERACT_TARGET_ID = "cockpit-hologram-brain";
export const HOLO_INTERACT_HOST_CLASS = "cockpit-body-starmap";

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

export function planCockpitHoloInteract(opts: {
  density?: HoloInteractDensity; motion?: boolean;
  reducedMotion?: boolean;
} = {}) {
  const snap = ownSnapshot(opts,
    new Set(["density", "motion", "reducedMotion"]));
  if (!snap.ok)
    return { ok: false as const, reason: "invalid_holo_interact_input", price: null };
  const density = snap.fields.get("density") ?? "luxury";
  if (density !== "basic" && density !== "luxury")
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
  // Three depth planes: far nebula barely moves, near stars
  // swing most — that differential IS the hologram depth.
  const layers = [
    { id: "far", depth: 0.2, parallax_px: luxury ? 6 : 3, blur_px: 2 },
    { id: "mid", depth: 0.55, parallax_px: luxury ? 14 : 7, blur_px: 0 },
    { id: "near", depth: 1, parallax_px: luxury ? 26 : 12, blur_px: 0 },
  ];
  return {
    ok: true as const, density,
    layer_name: "holo_interact" as const,
    target_id: HOLO_INTERACT_TARGET_ID,
    host_class: HOLO_INTERACT_HOST_CLASS,
    wraps_existing_organ: true,
    solid_fill: false, solid_border: false,
    layers, layer_count: layers.length,
    perspective_px: luxury ? 900 : 1100,
    parallax: {
      pointer: true, touch_drag: true,
      max_shift_px: layers[2].parallax_px,
      lerp: 0.08, // inertial smoothing, no jitter
    },
    float: {
      levitate: true,
      amplitude_px: luxury ? 10 : 5,
      period_ms: 5200,
      shadow_blur_px: luxury ? 42 : 24,
      shadow_opacity: 0.45,
    },
    drag_rotate: {
      enabled: true,
      max_yaw_deg: luxury ? 18 : 10,
      max_pitch_deg: luxury ? 12 : 7,
      deg_per_px: 0.08,
      spring_back_ms: 650,
      // Rotation composes WITH organ pan/zoom, never replaces it.
      composes_with_pan_zoom: true,
    },
    glow: {
      colorful: true,
      colors: ["#22d3ee", "#f59e0b", "#a78bfa"],
      halo_blur_px: luxury ? 64 : 40,
      halo_opacity: luxury ? 0.5 : 0.32,
      breathe_ms: 4200,
      drop_shadow: `drop-shadow(0 0 ${luxury ? 18 : 10}px rgba(34,211,238,0.55))`,
    },
    scanlines: { enabled: luxury, opacity: 0.05, gap_px: 3 },
    motion_enabled: motionEnabled,
    asset_source: "procedural" as const, external_assets: [] as string[],
    summary_zh:
      `全息互动 · 三层视差（近层 ${layers[2].parallax_px}px）· 浮起 ${luxury ? 10 : 5}px` +
      ` · 拖转 yaw±${luxury ? 18 : 10}° pitch±${luxury ? 12 : 7}° 松手回弹` +
      ` · 青金紫辉光` + (motionEnabled ? "" : " · 静止（减少动态）"),
    price: null, purchasable: false,
  };
}
