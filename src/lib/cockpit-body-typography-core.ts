// Body typography layer 6 (奢侈字体图标入本体
// 2026-12-23): serif display type + thin-line icons wired
// INTO the single-face control room — panel buttons carry
// self-drawn thin-line glyphs, headings read serif with
// wide tracking, numerals serif. Reuses the luxury
// typography organ single source (no duplicate catalog,
// no webfont, no external icon font). price=null.
import {
  planCockpitLuxuryTypography, type TypeDensity,
} from "./cockpit-luxury-typography-core";
import { BACKDROP_TARGET_ID } from "./cockpit-body-backdrop-core";

// Single-face button columns -> thin-line glyph keys.
export const BODY_TYPE_BUTTONS = [
  { button_id: "cockpit-panel-btn-status", icon: "panel" },
  { button_id: "cockpit-panel-btn-market", icon: "shop" },
  { button_id: "cockpit-panel-btn-medals", icon: "membership" },
  { button_id: "cockpit-panel-btn-theme", icon: "star" },
] as const;

// Type roles bound to control-room selectors.
export const BODY_TYPE_ROLES = [
  { role: "eyebrow", selector: "#cockpit-control-room .cockpit-eyebrow" },
  { role: "display", selector: "#cockpit-control-room .cockpit-display" },
  { role: "title", selector: "#cockpit-control-room h1, #cockpit-control-room h2" },
  { role: "heading", selector: "#cockpit-control-room h3, #cockpit-control-room h4" },
  { role: "body", selector: "#cockpit-control-room .cockpit-button-panel" },
  { role: "caption", selector: "#cockpit-control-room .cockpit-caption" },
  { role: "numeral", selector: "#cockpit-control-room .cockpit-numeral" },
] as const;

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

export function planCockpitBodyTypography(opts: {
  density?: TypeDensity; strokeWidth?: number;
} = {}) {
  const snap = ownSnapshot(opts, new Set(["density", "strokeWidth"]));
  if (!snap.ok)
    return { ok: false as const, error: "invalid_body_typography_input",
      price: null, purchasable: false };
  const base = planCockpitLuxuryTypography({
    density: snap.fields.get("density") as never,
    strokeWidth: snap.fields.get("strokeWidth") as never,
  });
  if (!base.ok) return base;
  const byKey = new Map(base.icons.map((i) => [i.key, i]));
  const buttons = BODY_TYPE_BUTTONS.map((b) => ({
    ...b, glyph: byKey.get(b.icon) ?? null,
  }));
  if (buttons.some((b) => b.glyph === null))
    return { ok: false as const, error: "button_glyph_missing",
      price: null, purchasable: false };
  return {
    ok: true as const,
    layer: 6 as const, layer_name: "body_typography" as const,
    target_id: BACKDROP_TARGET_ID,
    mode: "single_face" as const,
    density: base.density,
    grid: base.grid, stroke_width: base.stroke_width,
    stroke_linecap: base.stroke_linecap, fill: base.fill,
    icon_count: base.icon_count, icons: base.icons,
    type_scale: base.type_scale, font_stacks: base.font_stacks,
    css_vars: base.css_vars,
    buttons, roles: BODY_TYPE_ROLES.map((r) => ({ ...r })),
    button_selector: "#cockpit-control-room .cockpit-panel-buttons button",
    organ: "CockpitLuxuryTypography" as const,
    asset_source: "self_drawn" as const,
    external_assets: [] as string[],
    summary_zh:
      `本体第六层 · 奢侈字体图标接单面 · 衬线大字宽字距 · ` +
      `${base.icon_count} 细线图标 · 按钮栏目带图标`,
    price: null, purchasable: false,
  };
}
