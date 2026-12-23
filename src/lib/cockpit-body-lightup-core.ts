// Body lightup layer 4 (点亮时刻入本体 2026-12-23):
// switch-on / tier-upgrade glow ceremony mounted INSIDE
// the control-room main interface (#cockpit-control-room)
// above backdrop/columns/frame — expanding rings from the
// brain center, switch cyan / tier gold, pointer-events
// none, never blocks touch. Moments come from the existing
// lightup ledger face (single source, no duplicate organ);
// this core only plans the in-body ceremony geometry.
// Sound off by default; reduced-motion static glow.
// price=null, not deployed.
import { lightupGlow } from "./membership-lightup-moment-core";
import { BACKDROP_COLUMN_IDS, BACKDROP_TARGET_ID } from "./cockpit-body-backdrop-core";

export type BodyLightupDensity = "basic" | "luxury";
export type BodyLightupKind = "switch_on" | "tier_upgrade";

export function planCockpitBodyLightup(opts: {
  density?: BodyLightupDensity; kind?: BodyLightupKind;
  motion?: boolean; reducedMotion?: boolean;
} = {}) {
  const density = opts.density ?? "luxury";
  if (density !== "basic" && density !== "luxury")
    return { ok: false as const, reason: "unknown_density", price: null };
  const kind = opts.kind ?? "switch_on";
  if (kind !== "switch_on" && kind !== "tier_upgrade")
    return { ok: false as const, reason: "unknown_kind", price: null };
  if (opts.motion !== undefined && typeof opts.motion !== "boolean")
    return { ok: false as const, reason: "motion_must_be_boolean", price: null };
  if (opts.reducedMotion !== undefined && typeof opts.reducedMotion !== "boolean")
    return { ok: false as const, reason: "reduced_motion_must_be_boolean", price: null };
  const glow = lightupGlow(kind);
  const motionEnabled = opts.motion !== false && opts.reducedMotion !== true;
  const rings = density === "luxury" ? glow.rings : Math.max(2, glow.rings - 1);
  return {
    ok: true as const, density, kind,
    layer: 4 as const, layer_name: "body_lightup" as const,
    target_id: BACKDROP_TARGET_ID,
    column_ids: [...BACKDROP_COLUMN_IDS],
    center: { x: 0.5, y: 0.5 },
    z_index: 3, frame_z_index: 0, column_z_index: 1, backdrop_z_index: 0,
    pointer_events: "none" as const,
    position: "absolute" as const, inset: 0, overflow: "hidden" as const,
    solid_fill: false, solid_border: false,
    color: glow.color, duration_ms: glow.duration_ms,
    ring_count: rings,
    ring_delay_ms: motionEnabled ? 220 : 0,
    pulse: motionEnabled ? glow.pulse : "static_glow",
    motion_enabled: motionEnabled,
    sound: false as const,
    // Ceremony plays once per pending moment from the
    // lightup ledger face, then marks seen via existing
    // lightup_moment_seen — never replayed, never invented.
    moment_source: "lightup_moment_face" as const,
    seen_action: "lightup_moment_seen" as const,
    plays_once_per_moment: true,
    asset_source: "procedural" as const, external_assets: [] as string[],
    summary_zh:
      `本体第四层 · 点亮时刻接控制室 · ${kind === "tier_upgrade" ? "升档金光" : "开关青光"}` +
      ` · ${rings} 圈扩散` + (motionEnabled ? "" : " · 静止光晕（减少动态）"),
    price: null, purchasable: false,
  };
}
