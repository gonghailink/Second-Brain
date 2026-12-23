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
const STAR_COUNT: Record<BackdropDensity, number> = { basic: 380, luxury: 900 };
// Colorful stardust field (多彩星尘加密): fine grains in
// eight hues clustered along the galactic band, denser than
// stars, twinkle+slow drift. Procedural, no external asset.
const STARDUST_COUNT: Record<BackdropDensity, number> = { basic: 700, luxury: 1800 };
export const STARDUST_HUES = [
  [34,211,238],[167,139,250],[232,121,249],[52,211,153],
  [251,191,36],[244,114,182],[96,165,250],[45,212,191],
] as const;
function dustRng(seed: string) {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  let s = (h >>> 0) || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
}
export function generateStardust(seed: string, count: number) {
  const rand = dustRng(seed + ":stardust");
  return Array.from({ length: count }, () => {
    const x = rand();
    // Cluster near diagonal galactic band y = 0.85 - 0.7x.
    const bandY = 0.85 - 0.7 * x;
    const spread = (rand() + rand() + rand()) / 3 - 0.5;
    const y = Math.min(1, Math.max(0, bandY + spread * 0.9));
    return {
      x, y, r: 0.3 + rand() * 1.1,
      rgb: [...STARDUST_HUES[Math.floor(rand() * STARDUST_HUES.length)]],
      alpha: 0.25 + rand() * 0.65,
      twinkle: 0.5 + rand() * 2, phase: rand() * Math.PI * 2,
      drift: (rand() - 0.5) * 0.01,
    };
  });
}
// Full-screen nebula wash (背景绚丽入镜): large multi-hue
// blobs on a grid so EVERY quadrant glows colorful — the
// facade shot was large dark-cyan because puffs alone were
// too faint. Deterministic, screen-composited by client.
export function generateNebulaWash(seed: string, density: BackdropDensity) {
  const rand = dustRng(seed + ":nebula-wash");
  const cols = density === "luxury" ? 4 : 3, rows = density === "luxury" ? 3 : 2;
  const wash = [];
  for (let gy = 0; gy < rows; gy++) for (let gx = 0; gx < cols; gx++) {
    const i = gy * cols + gx;
    wash.push({
      x: (gx + 0.5) / cols + (rand() - 0.5) * 0.12,
      y: (gy + 0.5) / rows + (rand() - 0.5) * 0.12,
      radius: 0.42 + rand() * 0.24,
      alpha: 0.035 + rand() * 0.015,
      rgb: [...STARDUST_HUES[i % STARDUST_HUES.length]],
      phase: rand() * Math.PI * 2,
    });
  }
  const quadrants = new Set(wash.map((w) => `${w.x < 0.5 ? 0 : 1},${w.y < 0.5 ? 0 : 1}`));
  return { wash, coverage: quadrants.size / 4 };
}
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
  const stardust = generateStardust(seed, STARDUST_COUNT[density]);
  const deepRaw = generateDeepSpace(seed, density);
  // Deep-space exposure: screen-stacking wash+puffs+aurora+
  // cores washed the frame to pale grey. Cap every layer so
  // hues glow on a dark base instead of summing to white.
  const deep = {
    ...deepRaw,
    puffs: deepRaw.puffs.map((p) => ({ ...p, alpha: Math.min(0.07, p.alpha * 0.18) })),
    aurora: deepRaw.aurora.map((a) => ({ ...a, alpha: Math.min(0.05, a.alpha * 0.25) })),
  };
  const nebula = generateNebulaWash(seed, density);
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
    stardust, stardust_count: stardust.length, stardust_hues: STARDUST_HUES.length,
    puffs: deep.puffs, puff_count: deep.puffs.length,
    cores: deep.cores, core_count: deep.cores.length,
    dust: deep.dust, dust_count: deep.dust.length,
    aurora: deep.aurora, aurora_count: deep.aurora.length,
    nebula_wash: nebula.wash, nebula_wash_count: nebula.wash.length,
    nebula_coverage: nebula.coverage, full_screen_nebula: true as const,
    // Mount contract: nebula canvas is z0, so the brain
    // section (absolute inset-0, z1) must stay transparent —
    // its opaque inline gradient covered the nebula whole
    // and the colorful background never reached the frame.
    nebula_mount: {
      visible_in_frame: true as const,
      brain_surface_transparent: true as const,
      opaque_cover: false as const,
    },
    // Mount guarantee: config failure (401/429/network)
    // must not leave the background near-black — client
    // mounts a mirrored colorful fallback, first frame
    // painted synchronously, nebula in frame regardless.
    mount: {
      fallback_on_config_failure: true as const,
      first_frame_static: true as const,
      nebula_in_frame: true as const,
    },
    band: { angle: -0.42, width: 0.34, alpha: density === "luxury" ? 0.1 : 0.06 },
    vignette: 0.55,
    // Bottom-row exposure cap (see holo-frame-bg): wash,
    // aurora and puffs fade across the bottom zone.
    bottom_row_exposure: {
      zone_px: 110, alpha_cap: 0.3, fade: true as const,
      white_band: false as const,
    },
    // 绚丽多彩: violet/magenta/cyan/emerald/gold glow wash.
    exposure: {
      deep_space: true as const, washed_white: false as const,
      wash_alpha_cap: 0.06, puff_alpha_cap: 0.08,
      aurora_alpha_cap: 0.06, core_alpha_cap: 0.09,
      // Mobile deep-space: narrow tall frame stacks the
      // same blobs over far less width and radii keyed to
      // the long edge cover the whole screen — screen
      // stacking washes to white. Narrow frames scale
      // every glow alpha down and key radii to short edge.
      // Desktop deep-space: this backdrop IS the fullscreen
      // facade layer (measured mean brightness 68 vs <=17 for
      // every other canvas, 2026-12-24); undamped glow=1 on a
      // max-edge radius basis screen-stacks wash+400 puffs+
      // aurora+cores to near-white. The earlier desktop
      // downshift landed on the deep-space section, not this
      // layer, so it never reached the visual stack. Desktop
      // now damps like mobile, radii on geometric mean.
      desktop: {
        alpha_scale: 0.35,
        wash_alpha_cap: 0.02, puff_alpha_cap: 0.025,
        aurora_alpha_cap: 0.02, core_alpha_cap: 0.03,
        radius_basis: "geometric_mean" as const,
        deep_space: true as const, washed_white: false as const,
      },
      mobile: {
        max_width_px: 640, alpha_scale: 0.55,
        wash_alpha_cap: 0.04, puff_alpha_cap: 0.05,
        aurora_alpha_cap: 0.04, core_alpha_cap: 0.06,
        radius_basis: "short_edge" as const,
        deep_space: true as const, washed_white: false as const,
      },
    },
    // Dark deep-space base, never a light base: the hologram
    // layers are transparent/screen-blended, so whatever sits
    // under them IS the facade background. Opaque dark base
    // gradient (#0d1230 -> #02030c) under the colorful wash;
    // a transparent/light base lets the page surface show
    // through as washed white (dark reshot 2026-12-24).
    base: { deep_space: true as const, light_base: false as const,
      opaque: true as const, theme: "dark" as const },
    background: COLORFUL_BACKGROUND.replace(/0\.(38|32|28|22)/g,
      (m) => String(Number(m) / 4)),
    asset_source: "procedural" as const, external_assets: [] as string[],
    motion_enabled: motionEnabled,
    summary_zh:
      `本体第一层 · 绚丽多彩全息背景接控制室 · ${stars.length} 星 · 多彩星尘 ${stardust.length} 粒 · 星云 ${deep.cores.length} 团 · 极光带 ${deep.aurora.length} 条` +
      (motionEnabled ? " · 缓慢漂移闪烁" : " · 静止（减少动态）"),
    price: null, purchasable: false,
  };
}
