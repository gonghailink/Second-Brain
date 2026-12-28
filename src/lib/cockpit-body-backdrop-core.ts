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
function cleanSeed(v: unknown): v is string {
  return typeof v === "string" && v.length <= 128 &&
    !/[\uD800-\uDFFF\uFFFD\u0000-\u001F\u007F]/.test(
      v.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, ""));
}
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
  if (!Number.isSafeInteger(count) || count < 0) return [];
  const rand = dustRng((typeof seed === "string" ? seed.slice(0, 128) : "") + ":stardust");
  count = Math.min(count, 10000);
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
  const snap = ownSnapshot(opts,
    new Set(["density", "motion", "reducedMotion", "seed"]));
  if (!snap.ok)
    return { ok: false as const, reason: "invalid_body_backdrop_input", price: null };
  const density = snap.fields.get("density") ?? "luxury";
  if (density !== "basic" && density !== "luxury")
    return { ok: false as const, reason: "unknown_density", price: null };
  const motionIn = snap.fields.get("motion");
  if (motionIn !== undefined && typeof motionIn !== "boolean")
    return { ok: false as const, reason: "motion_must_be_boolean", price: null };
  const reducedIn = snap.fields.get("reducedMotion");
  if (reducedIn !== undefined && typeof reducedIn !== "boolean")
    return { ok: false as const, reason: "reduced_motion_must_be_boolean", price: null };
  const seedIn = snap.fields.get("seed");
  if (seedIn !== undefined && typeof seedIn !== "string")
    return { ok: false as const, reason: "seed_must_be_string", price: null };
  if (typeof seedIn === "string" && seedIn !== "" && !cleanSeed(seedIn))
    return { ok: false as const, reason: "invalid_seed", price: null };
  const seed = (seedIn as string) || "nexus-body-backdrop";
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
  const motionEnabled = ((motionIn as boolean | undefined) ?? true) && !((reducedIn as boolean | undefined) ?? false);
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

// ---- merged increment (liudi-merge-push2-1224): strict-validation core appended, origin implementation above preserved ----
// Cockpit body backdrop core — 全息背景堆叠 + 严格校验 (James 2026-12-23
// 奢侈又强大; 2026-12-24 指挥官: 全息是堆砌出来的). Pure logic, no
// bindings: layered nebula/starfield backdrop stack the canvas/CSS client
// renders behind the cockpit body. Facade is NOT finished: facade_ready
// pinned strictly false, any claim otherwise rejected — 未完成不冒充.
// accepted=false, price=null until Commander acceptance / James pricing.
// Not deployed.
export const BODY_BACKDROP_TINTS = [
  "#0b1e3a", "#123a6d", "#1d4ed8", "#312e81", "#134e4a",
] as const;
export type BodyBackdropTint = (typeof BODY_BACKDROP_TINTS)[number];

export const BODY_BACKDROP_LIMITS = {
  layers_min: 1, layers_max: 6,
  blur_px_min: 0, blur_px_max: 48,
  opacity_min: 0, opacity_max: 1,
  saturation_min: 0, saturation_max: 2,
} as const;

export interface BodyBackdropClaim {
  enabled: boolean;
  layers: number;
  blur_px: number;
  opacity: number;
  saturation: number;
  tint: string;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface BodyBackdropVerdict {
  ok: boolean;
  facade_ready: false;
  defects: string[];
}

// 同形字折叠: 西里尔/希腊/全角/零宽伪装键名一律规范化后比对.
const FOLD: Record<string, string> = {
  "а": "a", "с": "c", "е": "e", "о": "o", "р": "p", "х": "x",
  "у": "y", "і": "i", "ј": "j", "ѕ": "s", "т": "t", "ԁ": "d",
};
function foldKey(k: string): string {
  let out = "";
  for (const ch of k.normalize("NFKC")) {
    if (ch === "​" || ch === "‌" || ch === "‍" || ch === "﻿") continue;
    out += FOLD[ch] ?? FOLD[ch.toLowerCase()] ?? ch;
  }
  return out.toLowerCase();
}

const ALLOWED_KEYS = new Set([
  "enabled", "layers", "blur_px", "opacity", "saturation", "tint",
  "facade_ready", "accepted", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** 严格校验一份背景声明. 精确键集 (多余/缺失/同形字/零宽/全角伪装
 *  键一律拒); enabled 严格 boolean; layers 整数 1..6; blur_px 有限数
 *  0..48; opacity 有限数 0..1; saturation 有限数 0..2 (字符串数/NaN/
 *  Infinity/boolean 冒充数一律拒); tint 须在白名单; facade_ready/
 *  accepted 恒严格 false; price 恒 null. Fail-closed, 不抛错. */
export function validateBodyBackdropClaim(input: unknown): BodyBackdropVerdict {
  const defects: string[] = [];
  const done = (): BodyBackdropVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const snap = ownSnapshot(input, ALLOWED_KEYS);
  const rec: Record<string, unknown> = Object.create(null);
  if (snap.ok) for (const [k, v] of snap.fields) rec[k] = v;
  else {
    // Inherited/hidden/accessor/ghost fields never count as declared:
    // name every allowed field not own-enumerable-data as missing.
    for (const k of Reflect.ownKeys(input)) {
      if (typeof k !== "string" || !ALLOWED_KEYS.has(k))
        defects.push(`bad-key:${String(k)}`);
    }
  }
  const seen = new Set<string>();
  for (const k of Object.keys(rec)) {
    const folded = foldKey(k);
    if (k !== folded || !ALLOWED_KEYS.has(k)) defects.push(`bad-key:${k}`);
    if (seen.has(folded)) defects.push(`dup-key:${folded}`);
    seen.add(folded);
  }
  for (const k of ALLOWED_KEYS) {
    if (!(k in rec)) defects.push(`missing:${k}`);
  }
  if ("enabled" in rec && typeof rec.enabled !== "boolean") {
    defects.push("enabled-not-boolean");
  }
  if ("layers" in rec) {
    const v = rec.layers;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < BODY_BACKDROP_LIMITS.layers_min ||
        v > BODY_BACKDROP_LIMITS.layers_max) {
      defects.push("layers-out-of-range");
    }
  }
  const ranged: Array<[string, number, number]> = [
    ["blur_px", BODY_BACKDROP_LIMITS.blur_px_min, BODY_BACKDROP_LIMITS.blur_px_max],
    ["opacity", BODY_BACKDROP_LIMITS.opacity_min, BODY_BACKDROP_LIMITS.opacity_max],
    ["saturation", BODY_BACKDROP_LIMITS.saturation_min, BODY_BACKDROP_LIMITS.saturation_max],
  ];
  for (const [k, lo, hi] of ranged) {
    if (k in rec && (!isFiniteNumber(rec[k]) || rec[k] < lo || rec[k] > hi)) {
      defects.push(`${k}-out-of-range`);
    }
  }
  if ("tint" in rec &&
      !(BODY_BACKDROP_TINTS as readonly string[]).includes(rec.tint as string)) {
    defects.push("tint-not-allowed");
  }
  if ("facade_ready" in rec && rec.facade_ready !== false) {
    defects.push("facade-claimed-ready");
  }
  if ("accepted" in rec && rec.accepted !== false) {
    defects.push("accepted-claimed");
  }
  if ("price" in rec && rec.price !== null) {
    defects.push("price-claimed");
  }
  return done();
}

/** 当前实盘默认声明: 唯一合法形状, 供组装后过 validateBodyBackdropClaim. */
export function currentBodyBackdropClaim(): BodyBackdropClaim {
  return {
    enabled: true,
    layers: 4,
    blur_px: 24,
    opacity: 0.9,
    saturation: 1.25,
    tint: BODY_BACKDROP_TINTS[0],
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

function hexToRgb(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

/** 堆叠背景: 每层径向星云渐变, 位置轮转、透明度衰减, 返回 CSS
 *  background 串. 输入先过严格校验, 不合法或 enabled=false 返回
 *  空串 (fail-closed). */
export function bodyBackdropStack(claim: unknown): string {
  if (!validateBodyBackdropClaim(claim).ok) return "";
  const snap = ownSnapshot(claim, ALLOWED_KEYS);
  if (!snap.ok) return "";
  const c = Object.fromEntries(snap.fields) as unknown as BodyBackdropClaim;
  if (!c.enabled || c.opacity === 0) return "";
  const [r, g, b] = hexToRgb(c.tint);
  const positions = ["20% 30%", "80% 20%", "65% 75%", "30% 85%", "50% 50%", "90% 60%"];
  const parts: string[] = [];
  for (let i = 0; i < c.layers; i++) {
    const alpha = c.opacity * Math.pow(0.7, i);
    parts.push(
      `radial-gradient(circle at ${positions[i]}, ` +
      `rgba(${r},${g},${b},${alpha.toFixed(4)}) 0%, transparent 60%)`,
    );
  }
  return parts.join(", ");
}

/** 规划背景: opts 精确键集严格校验, reducedMotion 关背景堆叠.
 *  非法输入返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitBodyBackdropStrict(opts: {
  layers?: number; blurPx?: number; opacity?: number;
  saturation?: number; tint?: string; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "layers", "blurPx", "opacity", "saturation", "tint", "reducedMotion",
  ]);
  const snap = ownSnapshot(opts, allowed);
  if (!snap.ok) return fail("invalid_body_backdrop_input");
  const get = (k: string) => snap.fields.get(k);
  if (get("reducedMotion") !== undefined &&
      typeof get("reducedMotion") !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: BodyBackdropClaim = {
    ...currentBodyBackdropClaim(),
    enabled: !((get("reducedMotion") as boolean | undefined) ?? false),
    ...(get("layers") !== undefined ? { layers: get("layers") as number } : {}),
    ...(get("blurPx") !== undefined ? { blur_px: get("blurPx") as number } : {}),
    ...(get("opacity") !== undefined ? { opacity: get("opacity") as number } : {}),
    ...(get("saturation") !== undefined ? { saturation: get("saturation") as number } : {}),
    ...(get("tint") !== undefined ? { tint: get("tint") as string } : {}),
  };
  const verdict = validateBodyBackdropClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    stack: bodyBackdropStack(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? `全息背景堆叠 ${claim.layers} 层 · 模糊 ${claim.blur_px}px · 饱和 ${claim.saturation}`
      : "背景静止（减少动态）",
  };
}
