// Mobile holographic button (手机端全息按钮 2026-12-23):
// touch ripple with light propagation rings, magnetic
// amplification toward the touch point, cyan outline glow,
// press feedback. Touch target never below 44px. Reduced
// motion / motion off = static outline only, still tappable.
// Pure geometry/physics core; client renders only.
// price=null, not deployed.
export type HoloButtonDensity = "basic" | "luxury";
export const MIN_TOUCH_TARGET_PX = 44;
const PARAMS: Record<HoloButtonDensity, {
  ripple_ms: number; ripple_rings: number; ring_delay_ms: number;
  magnet_scale: number; press_scale: number; glow_px: number;
  outline: string; glow: string;
}> = {
  basic: { ripple_ms: 520, ripple_rings: 2, ring_delay_ms: 90,
    magnet_scale: 1.04, press_scale: 0.97, glow_px: 10,
    outline: "#22d3ee", glow: "rgba(34,211,238,0.55)" },
  luxury: { ripple_ms: 720, ripple_rings: 3, ring_delay_ms: 110,
    magnet_scale: 1.07, press_scale: 0.96, glow_px: 18,
    outline: "#22d3ee", glow: "rgba(34,211,238,0.8)" },
};

// Ripple light propagation: ring radius grows to cover the
// button diagonal from the touch point, alpha fades out.
// Returns null once the ring has fully propagated.
export function rippleRing(ageMs: number, delayMs: number,
  durationMs: number, maxRadiusPx: number) {
  const t = (ageMs - delayMs) / durationMs;
  if (!Number.isFinite(t) || t < 0 || t >= 1) return null;
  const ease = 1 - Math.pow(1 - t, 3); // fast attack, soft tail
  return { radius_px: maxRadiusPx * ease, alpha: (1 - t) * 0.85 };
}
// Magnetic amplification: button scales up leaning toward the
// touch point; transform-origin follows the finger so the
// growth feels pulled by the touch, clamped inside the box.
export function magnetAmplify(rect: { width: number; height: number },
  touchX: number, touchY: number, magnetScale: number) {
  const ox = Math.max(0, Math.min(1, touchX / Math.max(1, rect.width)));
  const oy = Math.max(0, Math.min(1, touchY / Math.max(1, rect.height)));
  return { scale: magnetScale, origin_x: ox, origin_y: oy };
}
// Press feedback: quick dip on press, spring back on release.
export function pressScale(phase: "down" | "up" | "idle",
  pressScaleValue: number, magnetScale: number) {
  if (phase === "down") return pressScaleValue;
  if (phase === "up") return magnetScale;
  return 1;
}
// Effective touch target: requested size raised to the 44px
// floor, never shrunk below it.
export function effectiveTouchTarget(requestedPx: number): number {
  if (!Number.isFinite(requestedPx)) return MIN_TOUCH_TARGET_PX;
  return Math.max(MIN_TOUCH_TARGET_PX, Math.round(requestedPx));
}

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

export function planCockpitHoloButton(opts: {
  density?: HoloButtonDensity; motion?: boolean;
  reducedMotion?: boolean; touchTargetPx?: number;
} = {}) {
  const snap = ownSnapshot(opts,
    new Set(["density", "motion", "reducedMotion", "touchTargetPx"]));
  if (!snap.ok)
    return { ok: false as const, reason: "invalid_holo_button_input", price: null };
  const density = snap.fields.get("density") ?? "luxury";
  if (density !== "basic" && density !== "luxury")
    return { ok: false as const, reason: "unknown_density", price: null };
  for (const k of ["motion", "reducedMotion"] as const) {
    const v = snap.fields.get(k);
    if (v !== undefined && typeof v !== "boolean")
      return { ok: false as const, reason: `${k}_must_be_boolean`, price: null };
  }
  const touchTargetPx = snap.fields.get("touchTargetPx");
  if (touchTargetPx !== undefined &&
    (typeof touchTargetPx !== "number" ||
     !Number.isFinite(touchTargetPx) || touchTargetPx <= 0))
    return { ok: false as const, reason: "touch_target_invalid", price: null };
  const p = PARAMS[density];
  const motionEnabled = ((snap.fields.get("motion") as boolean | undefined) ?? true) &&
    !((snap.fields.get("reducedMotion") as boolean | undefined) ?? false);
  return {
    ok: true as const, density, ...p,
    min_touch_target_px: MIN_TOUCH_TARGET_PX,
    touch_target_px: effectiveTouchTarget(
      (touchTargetPx as number | undefined) ?? MIN_TOUCH_TARGET_PX),
    motion_enabled: motionEnabled,
    ripple_enabled: motionEnabled,
    magnet_enabled: motionEnabled,
    press_feedback_enabled: motionEnabled,
    outline_always: true,
    button_selector: "button, [role='button'], [data-holo-button]",
    summary_zh: motionEnabled
      ? `全息按钮 · 触摸涟漪${p.ripple_rings}圈光传播 · 磁吸放大${p.magnet_scale} · 青光描边 · 触摸目标≥${MIN_TOUCH_TARGET_PX}px`
      : `全息按钮静止（减少动态）· 青光描边保留 · 触摸目标≥${MIN_TOUCH_TARGET_PX}px`,
    price: null, purchasable: false,
  };
}
