// Head-coupled parallax （头耦视差 2026-12-23): the whole
// hologram shifts against the viewer's head — mouse position
// on desktop, phone tilt (deviceorientation) on mobile —
// far layers barely move, near layers swing most, so the
// single-face main interface gains real depth like looking
// INTO a hologram. Layer depths reuse holo-interact single
// source. Tilt needs explicit user opt-in (iOS permission
// gesture); sensor data stays on device, never uploaded.
// Reduced motion = still. price=null, sellable=0, not deployed.
import { planCockpitHoloInteract } from "./cockpit-holo-interact-core";

export const HEAD_PARALLAX_TARGET_ID = "cockpit-control-room";

// Own-face snapshot: only own enumerable data descriptors count;
// inherited/hidden fields read absent (an inherited tiltOptIn
// must not impersonate the user's own sensor opt-in), accessors
// never invoked, ghost/hidden/symbol keys reject the whole input.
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
const deny = (reason: string) =>
  ({ ok: false as const, reason, price: null,
    sellable: 0 as const, purchasable: false as const });

export function planCockpitHeadParallax(opts: {
  density?: "basic" | "luxury"; motion?: boolean;
  reducedMotion?: boolean; tiltOptIn?: boolean;
} = {}) {
  const snap = ownSnapshot(opts, new Set([
    "density", "motion", "reducedMotion", "tiltOptIn",
  ]));
  if (!snap.ok) return deny("invalid_head_parallax_input");
  const tiltOptIn = snap.fields.get("tiltOptIn");
  if (tiltOptIn !== undefined && typeof tiltOptIn !== "boolean")
    return deny("tilt_opt_in_must_be_boolean");
  // Only the holo-interact keys go downstream: passing the whole
  // opts (with tiltOptIn) into its own-face snapshot rejected
  // every tilt opt-in, including batch10's present-undefined.
  const base = planCockpitHoloInteract({
    density: snap.fields.get("density") as never,
    motion: snap.fields.get("motion") as never,
    reducedMotion: snap.fields.get("reducedMotion") as never,
  });
  if (!base.ok) return deny(base.reason);
  const luxury = base.density === "luxury";
  return {
    ok: true as const, density: base.density,
    layer_name: "head_parallax" as const,
    target_id: HEAD_PARALLAX_TARGET_ID,
    single_face: true, side_columns: 0,
    solid_fill: false, solid_border: false,
    // Same three depth planes as holo-interact (single source).
    layers: base.layers, layer_count: base.layer_count,
    perspective_px: base.perspective_px,
    mouse: {
      enabled: true,
      // Normalized -1..1 from screen center; near layer full swing.
      max_shift_px: luxury ? 26 : 12,
      max_yaw_deg: luxury ? 6 : 3,
      max_pitch_deg: luxury ? 4 : 2,
      lerp: 0.06, // head inertia, no jitter
      leave_recenters: true,
    },
    tilt: {
      // Phone tilt: gamma (left-right) / beta (front-back),
      // clamped so normal holding angle is the neutral pose.
      requires_opt_in: true,
      opt_in: (tiltOptIn as boolean | undefined) ?? false,
      permission_gesture: "user_tap",
      gamma_range_deg: luxury ? 24 : 16,
      beta_neutral_deg: 45,
      beta_range_deg: luxury ? 20 : 14,
      max_shift_px: luxury ? 26 : 12,
      lerp: 0.08,
      sensor_stays_on_device: true, uploaded: false,
      unsupported_named: "tilt_unsupported",
    },
    compose: {
      // Head shift composes with drag-rotate/pan/zoom, never fights.
      with_drag_rotate: true, with_pan_zoom: true,
      css_vars: ["--head-x", "--head-y", "--head-yaw", "--head-pitch"],
    },
    motion_enabled: base.motion_enabled,
    asset_source: "procedural" as const, external_assets: [] as string[],
    summary_zh:
      `头耦视差 · 鼠标/手机倾斜驱动三层位移（近层 ${luxury ? 26 : 12}px）` +
      ` · 倾斜须亲手开启 · 传感器不出设备` +
      (base.motion_enabled ? "" : " · 静止（减少动态）"),
    price: null, sellable: 0 as const, purchasable: false,
  };
}
