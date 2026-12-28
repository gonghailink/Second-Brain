// Luxury cockpit icon + typography system (奢侈图标排版
// 2026-12-23): CMD072 construction step 2 (细线图标+奢侈
// 排版). Self-drawn thin-line SVG icon set on a 24 grid
// (stroke only, round caps — no external icon font, no
// licence risk) plus a serif display type scale with wide
// letter-spacing, shipped as CSS variables. System serif
// stacks only (no webfont download). Pure config core;
// client renders only. price=null, sellable=0, not deployed.

// Own-face snapshot: only own enumerable data descriptors
// count; inherited/hidden fields read absent (an inherited
// density/strokeWidth cannot impersonate a declared facade
// setting), accessors never invoked, ghost/hidden/symbol
// keys reject the whole input.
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
export type TypeDensity = "basic" | "luxury";

export interface LuxuryIcon {
  key: string;
  label_zh: string;
  paths: string[]; // stroke paths on a 24x24 grid
}

// Hand-drawn thin-line glyphs for the cockpit columns.
// Every path stays inside the 24 grid; fill is always none.
export const LUXURY_ICONS: LuxuryIcon[] = [
  { key: "brain", label_zh: "大脑", paths: [
    "M9 4a3.5 3.5 0 0 0-3.5 3.5c-1.4.4-2.5 1.7-2.5 3.3 0 1 .4 1.9 1.1 2.5A3.8 3.8 0 0 0 8 20.4c.6 0 1-.4 1-1V6c0-1.1 0-2 0-2Z",
    "M15 4a3.5 3.5 0 0 1 3.5 3.5c1.4.4 2.5 1.7 2.5 3.3 0 1-.4 1.9-1.1 2.5A3.8 3.8 0 0 1 16 20.4c-.6 0-1-.4-1-1V6c0-1.1 0-2 0-2Z",
    "M12 4v16"] },
  { key: "bus", label_zh: "总线", paths: [
    "M12 12h.01", "M12 12 5 6", "M12 12l7-6", "M12 12l-6 6", "M12 12l6 6",
    "M5 6a1.8 1.8 0 1 0 0-3.6A1.8 1.8 0 0 0 5 6Z",
    "M19 6a1.8 1.8 0 1 0 0-3.6A1.8 1.8 0 0 0 19 6Z",
    "M6 21.6a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6Z",
    "M18 21.6a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6Z",
    "M12 14.6a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2Z"] },
  { key: "panel", label_zh: "面板", paths: [
    "M4 20a8.5 8.5 0 1 1 16 0", "M12 15l4.2-4.2", "M12 15h.01",
    "M4.6 15.5h1.8", "M19.4 15.5h-1.8", "M12 6.8V5"] },
  { key: "membership", label_zh: "会员", paths: [
    "M3.5 8.5 7 5l5 4.5L17 5l3.5 3.5L19 18H5L3.5 8.5Z",
    "M5 21h14"] },
  { key: "organ", label_zh: "器官", paths: [
    "M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z",
    "M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"] },
  { key: "data", label_zh: "数据", paths: [
    "M4 4v16h16", "M7.5 15.5 11 10l3 2.5 4.5-6"] },
  { key: "skill", label_zh: "技能", paths: [
    "M12 3l1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3Z",
    "M19 15.5l.8 2.2 2.2.8-2.2.8L19 21.5l-.8-2.2-2.2-.8 2.2-.8.8-2.2Z"] },
  { key: "creation", label_zh: "创作", paths: [
    "M16.5 4.5a2.1 2.1 0 0 1 3 3L8 19l-4 1 1-4L16.5 4.5Z",
    "M14.5 6.5l3 3"] },
  { key: "task", label_zh: "任务", paths: [
    "M5 6.5h14M5 12h14M5 17.5h8",
    "M3.5 6.5h.01M3.5 12h.01M3.5 17.5h.01"] },
  { key: "shop", label_zh: "店铺", paths: [
    "M4.5 9.5 6 4h12l1.5 5.5a3.2 3.2 0 0 1-6.3.9 3.2 3.2 0 0 1-2.4 0A3.2 3.2 0 0 1 4.5 9.5Z",
    "M6 12.5V20h12v-7.5", "M9.5 20v-4.5h5V20"] },
  { key: "shield", label_zh: "防护", paths: [
    "M12 3.5 5 6v5.5c0 4.4 3 7.4 7 9 4-1.6 7-4.6 7-9V6l-7-2.5Z",
    "M9 11.8l2.2 2.2L15.5 9.5"] },
  { key: "bell", label_zh: "通知", paths: [
    "M6 16v-5a6 6 0 1 1 12 0v5l1.5 3h-15L6 16Z",
    "M10 21a2.2 2.2 0 0 0 4 0"] },
  { key: "search", label_zh: "搜索", paths: [
    "M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13Z",
    "M15.3 15.3 20.5 20.5"] },
  { key: "voice", label_zh: "语音", paths: [
    "M12 15a3 3 0 0 0 3-3V6a3 3 0 1 0-6 0v6a3 3 0 0 0 3 3Z",
    "M5.5 11.5a6.5 6.5 0 0 0 13 0", "M12 18v3.5"] },
  { key: "star", label_zh: "星图", paths: [
    "M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8L12 3.5Z"] },
  { key: "settings", label_zh: "设置", paths: [
    "M5 7h9M18 7h1M5 12h3M12 12h7M5 17h11M20 17h-1",
    "M16 4.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4Z",
    "M10 9.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4Z",
    "M18 14.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4Z"] },
];

const SERIF = `"Songti SC","STSong","Noto Serif SC","Source Han Serif SC",Georgia,"Times New Roman",serif`;
const SANS = `-apple-system,"PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif`;

export interface TypeStep {
  role: string; family: "serif" | "sans"; size_px: number;
  weight: number; letter_spacing_em: number; line_height: number;
}

// Serif display ladder: big sizes, wide tracking — the
// luxury read. Basic density keeps the same ladder one
// notch calmer (smaller display, tighter tracking).
export function typeScale(density: TypeDensity): TypeStep[] {
  const lux = density === "luxury";
  return [
    { role: "eyebrow", family: "sans", size_px: 11, weight: 500,
      letter_spacing_em: lux ? 0.34 : 0.22, line_height: 1.5 },
    { role: "display", family: "serif", size_px: lux ? 46 : 36, weight: 600,
      letter_spacing_em: lux ? 0.12 : 0.06, line_height: 1.18 },
    { role: "title", family: "serif", size_px: lux ? 30 : 25, weight: 600,
      letter_spacing_em: lux ? 0.1 : 0.05, line_height: 1.25 },
    { role: "heading", family: "serif", size_px: lux ? 21 : 19, weight: 600,
      letter_spacing_em: lux ? 0.08 : 0.04, line_height: 1.35 },
    { role: "body", family: "sans", size_px: 15, weight: 400,
      letter_spacing_em: 0.01, line_height: 1.65 },
    { role: "caption", family: "sans", size_px: 12, weight: 400,
      letter_spacing_em: lux ? 0.06 : 0.03, line_height: 1.55 },
    { role: "numeral", family: "serif", size_px: lux ? 34 : 28, weight: 500,
      letter_spacing_em: lux ? 0.04 : 0.02, line_height: 1.2 },
  ];
}

export function planCockpitLuxuryTypography(input: {
  density?: TypeDensity;
  strokeWidth?: number;
} = {}) {
  const snap = ownSnapshot(input, new Set(["density", "strokeWidth"]));
  if (!snap.ok) {
    return { ok: false as const, error: "invalid_luxury_typography_input", price: null, sellable: 0 as const, purchasable: false };
  }
  // Present-undefined keeps the batch10 caller contract
  // (strokeWidth may arrive undefined): read as absent.
  const density = snap.fields.get("density") ?? "luxury";
  if (density !== "basic" && density !== "luxury") {
    return { ok: false as const, error: "unknown_density", price: null, sellable: 0 as const, purchasable: false };
  }
  // Thin line is the luxury signature: luxury 1.15, basic
  // 1.5 for small-size legibility. Explicit width must stay
  // inside the thin band — a fat stroke is refused, not
  // silently clamped.
  const stroke = snap.fields.get("strokeWidth") ??
    (density === "luxury" ? 1.15 : 1.5);
  if (typeof stroke !== "number" || !Number.isFinite(stroke) ||
      stroke < 0.8 || stroke > 2) {
    return { ok: false as const, error: "stroke_out_of_thin_band", price: null, sellable: 0 as const, purchasable: false };
  }
  const scale = typeScale(density);
  const cssVars: Record<string, string> = {
    "--lux-font-serif": SERIF,
    "--lux-font-sans": SANS,
    "--lux-icon-stroke": String(stroke),
    "--lux-icon-size": density === "luxury" ? "26px" : "22px",
  };
  for (const s of scale) {
    cssVars[`--lux-type-${s.role}-size`] = `${s.size_px}px`;
    cssVars[`--lux-type-${s.role}-spacing`] = `${s.letter_spacing_em}em`;
    cssVars[`--lux-type-${s.role}-leading`] = String(s.line_height);
    cssVars[`--lux-type-${s.role}-weight`] = String(s.weight);
  }
  return {
    ok: true as const,
    density,
    grid: 24,
    stroke_width: stroke,
    stroke_linecap: "round",
    fill: "none",
    icons: LUXURY_ICONS,
    icon_count: LUXURY_ICONS.length,
    type_scale: scale,
    font_stacks: { serif: SERIF, sans: SANS },
    css_vars: cssVars,
    price: null,
    sellable: 0 as const,
    purchasable: false,
  };
}
