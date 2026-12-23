// Body backdrop layer 1 (奢侈层入本体第一层 2026-12-23):
// starfield + deep-space nebula fused into ONE background
// layer mounted INSIDE the control-room main interface
// (#cockpit-control-room), behind the three columns — no
// longer standalone demo sections. Reference ruling: screen
// layout kept, background+frame holographic, no solid edge.
// Reuses seeded starfield/deep-space generators (single
// source, no duplicate organs). Pure config core; canvas
// client renders only. price=null, not deployed.
import { generateStars } from "./cockpit-starfield-core";
import { COLORFUL_BACKGROUND, generateDeepSpace } from "./cockpit-deep-space-core";

export type BackdropDensity = "basic" | "luxury";
const STAR_COUNT: Record<BackdropDensity, number> = { basic: 220, luxury: 520 };
export const BACKDROP_TARGET_ID = "cockpit-control-room";
export const BACKDROP_COLUMN_IDS = [
  "cockpit-left-column", "cockpit-hologram-brain", "cockpit-right-market",
] as const;

export function planCockpitBodyBackdrop(opts: {
  density?: BackdropDensity; motion?: boolean;
  reducedMotion?: boolean; seed?: string;
} = {}) {
  const density = opts.density ?? "luxury";
  if (density !== "basic" && density !== "luxury")
    return { ok: false as const, reason: "unknown_density", price: null };
  if (opts.motion !== undefined && typeof opts.motion !== "boolean")
    return { ok: false as const, reason: "motion_must_be_boolean", price: null };
  if (opts.reducedMotion !== undefined && typeof opts.reducedMotion !== "boolean")
    return { ok: false as const, reason: "reduced_motion_must_be_boolean", price: null };
  if (opts.seed !== undefined && typeof opts.seed !== "string")
    return { ok: false as const, reason: "seed_must_be_string", price: null };
  const seed = opts.seed || "nexus-body-backdrop";
  const stars = generateStars(seed, STAR_COUNT[density]);
  const deep = generateDeepSpace(seed, density);
  const motionEnabled = (opts.motion ?? true) && !(opts.reducedMotion ?? false);
  return {
    ok: true as const, density,
    layer: 1 as const, layer_name: "body_backdrop" as const,
    target_id: BACKDROP_TARGET_ID,
    column_ids: [...BACKDROP_COLUMN_IDS],
    // Backdrop sits behind columns, never intercepts touch.
    z_index: 0, column_z_index: 1, pointer_events: "none" as const,
    position: "absolute" as const, inset: 0, overflow: "hidden" as const,
    solid_fill: false, solid_border: false,
    stars, star_count: stars.length, star_layers: 3,
    puffs: deep.puffs, puff_count: deep.puffs.length,
    cores: deep.cores, core_count: deep.cores.length,
    dust: deep.dust, dust_count: deep.dust.length,
    aurora: deep.aurora, aurora_count: deep.aurora.length,
    band: { angle: -0.42, width: 0.34, alpha: density === "luxury" ? 0.1 : 0.06 },
    vignette: 0.55,
    // 绚丽多彩: violet/magenta/cyan/emerald/gold glow wash.
    background: COLORFUL_BACKGROUND,
    asset_source: "procedural" as const, external_assets: [] as string[],
    motion_enabled: motionEnabled,
    summary_zh:
      `本体第一层 · 绚丽多彩全息背景接控制室 · ${stars.length} 星 · 星云 ${deep.cores.length} 团 · 极光带 ${deep.aurora.length} 条` +
      (motionEnabled ? " · 缓慢漂移闪烁" : " · 静止（减少动态）"),
    price: null, purchasable: false,
  };
}
