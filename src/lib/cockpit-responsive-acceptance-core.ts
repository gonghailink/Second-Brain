// Cockpit dual-end responsive acceptance (双端响应式验收
// 2026-12-23): one checklist enforces mobile/desktop
// breakpoints, touch-target floor and feature parity —
// a feature that exists on desktop but not mobile (or
// vice versa) fails by name, never silently. Pure config
// core; client renders/applies only. price=null, sellable=0, not deployed.
export type ResponsiveBreakpoint = "mobile" | "tablet" | "desktop";

export const RESPONSIVE_BREAKPOINTS = [
  { key: "mobile", max_width: 767, columns: 1, touch_min_px: 44,
    font_min_px: 14, label_zh: "手机" },
  { key: "tablet", max_width: 1023, columns: 2, touch_min_px: 44,
    font_min_px: 14, label_zh: "平板" },
  { key: "desktop", max_width: null, columns: 3, touch_min_px: 32,
    font_min_px: 13, label_zh: "电脑" },
] as const;

// Canonical cockpit features that must exist on BOTH ends.
export const PARITY_FEATURES = [
  "knowledge_starmap", "left_status", "right_market",
  "skill_center", "data_center", "creation_center",
  "task_center", "member_center", "package_area",
  "document_create", "works_shelf", "notification",
] as const;

export function classifyViewport(width: number): ResponsiveBreakpoint | null {
  if (typeof width !== "number" || !Number.isFinite(width) || width <= 0)
    return null;
  if (width <= 767) return "mobile";
  if (width <= 1023) return "tablet";
  return "desktop";
}


// Own-face snapshot: only own enumerable data properties count
// as declared options/features. Inherited/hidden values read
// absent (never impersonate a declared option), accessors are
// never invoked, ghost/symbol keys reject the whole input.
function snapshotOwn(input: unknown, keys: Set<string>):
  | { ok: true; values: Record<string, unknown> } | { ok: false } {
  if (input === undefined) return { ok: true, values: Object.create(null) };
  if (typeof input !== "object" || input === null || Array.isArray(input))
    return { ok: false };
  const values: Record<string, unknown> = Object.create(null);
  for (const key of Reflect.ownKeys(input)) {
    if (typeof key !== "string" || !keys.has(key)) return { ok: false };
    const desc = Object.getOwnPropertyDescriptor(input, key);
    if (!desc || !desc.enumerable) continue;
    if (!("value" in desc)) return { ok: false };
    if (desc.value !== undefined) values[key] = desc.value;
  }
  return { ok: true, values };
}
const OPT_KEYS = new Set(["width", "pointerFine", "touchTargetPx",
  "fontPx", "horizontalScroll", "hoverOnly", "features"]);
const FEATURE_KEYS = new Set(["key", "mobile", "desktop"]);
function cleanKey(v: unknown): v is string {
  if (typeof v !== "string" || v.length === 0 || v.length > 128) return false;
  for (let i = 0; i < v.length; i++) {
    const c = v.charCodeAt(i);
    if (c < 0x20 || c === 0x7f || c === 0xfffd) return false;
    if (c >= 0xd800 && c <= 0xdbff) {
      const n = v.charCodeAt(i + 1);
      if (!(n >= 0xdc00 && n <= 0xdfff)) return false;
      i++;
    } else if (c >= 0xdc00 && c <= 0xdfff) return false;
  }
  return true;
}

type FeatureInput = { key?: unknown; mobile?: unknown; desktop?: unknown };

export function planCockpitResponsiveAcceptance(opts: {
  width?: number; pointerFine?: boolean;
  touchTargetPx?: number; fontPx?: number;
  horizontalScroll?: boolean; hoverOnly?: boolean;
  features?: FeatureInput[];
} = {}) {
  const snap = snapshotOwn(opts, OPT_KEYS);
  if (!snap.ok)
    return { ok: false as const, reason: "invalid_responsive_acceptance_input",
      price: null, sellable: 0 as const };
  const o = snap.values as typeof opts;
  const width = o.width ?? 390;
  const bp = classifyViewport(width);
  if (!bp || !Number.isInteger(width))
    return { ok: false as const, reason: "width_must_be_positive_integer", price: null, sellable: 0 as const };
  for (const [k, v] of [["pointerFine", o.pointerFine],
    ["horizontalScroll", o.horizontalScroll],
    ["hoverOnly", o.hoverOnly]] as const) {
    if (v !== undefined && typeof v !== "boolean")
      return { ok: false as const, reason: `${k}_must_be_boolean`, price: null, sellable: 0 as const };
  }
  const spec = RESPONSIVE_BREAKPOINTS.find((b) => b.key === bp)!;
  const touchTarget = o.touchTargetPx ?? spec.touch_min_px;
  if (typeof touchTarget !== "number" || !Number.isFinite(touchTarget) || touchTarget <= 0)
    return { ok: false as const, reason: "touchTargetPx_must_be_positive_number", price: null, sellable: 0 as const };
  const fontPx = o.fontPx ?? spec.font_min_px;
  if (typeof fontPx !== "number" || !Number.isFinite(fontPx) || fontPx <= 0)
    return { ok: false as const, reason: "fontPx_must_be_positive_number", price: null, sellable: 0 as const };
  const features = o.features ??
    PARITY_FEATURES.map((key) => ({ key, mobile: true, desktop: true }));
  if (!Array.isArray(features) || features.length === 0 || features.length > 256)
    return { ok: false as const, reason: "features_must_be_nonempty_array", price: null, sellable: 0 as const };
  const seen = new Set<string>();
  const parity: { key: string; mobile: boolean; desktop: boolean; pass: boolean }[] = [];
  for (const raw of features) {
    const fs = snapshotOwn(raw, FEATURE_KEYS);
    if (!fs.ok)
      return { ok: false as const, reason: "invalid_responsive_acceptance_input", price: null, sellable: 0 as const };
    const f = fs.values as FeatureInput;
    if (!cleanKey(f.key) ||
        typeof f.mobile !== "boolean" || typeof f.desktop !== "boolean")
      return { ok: false as const, reason: "feature_must_have_key_mobile_desktop_booleans", price: null, sellable: 0 as const };
    if (seen.has(f.key))
      return { ok: false as const, reason: `duplicate_feature:${f.key}`, price: null, sellable: 0 as const };
    seen.add(f.key);
    parity.push({ key: f.key, mobile: f.mobile, desktop: f.desktop,
      pass: f.mobile && f.desktop });
  }
  const touchRequired = bp === "desktop" && o.pointerFine === true
    ? spec.touch_min_px : Math.max(spec.touch_min_px, 44);
  const checklist = [
    { key: "breakpoint", label_zh: "断点归类", pass: true,
      detail_zh: `${width}px 属${spec.label_zh}断点，${spec.columns}栏` },
    { key: "touch_target", label_zh: "触摸目标", pass: touchTarget >= touchRequired,
      detail_zh: `目标${touchTarget}px，要求≥${touchRequired}px` },
    { key: "font_floor", label_zh: "字号下限", pass: fontPx >= spec.font_min_px,
      detail_zh: `字号${fontPx}px，要求≥${spec.font_min_px}px` },
    { key: "no_horizontal_scroll", label_zh: "无横向滚动",
      pass: o.horizontalScroll !== true,
      detail_zh: o.horizontalScroll === true ? "存在横向滚动" : "无横向滚动" },
    { key: "no_hover_only", label_zh: "非悬停独占",
      pass: bp === "desktop" || o.hoverOnly !== true,
      detail_zh: bp !== "desktop" && o.hoverOnly === true
        ? "触摸端功能只靠悬停" : "触摸可直达" },
    { key: "feature_parity", label_zh: "双端功能对等",
      pass: parity.every((p) => p.pass),
      detail_zh: parity.filter((p) => !p.pass).map((p) => p.key).join(",") ||
        `${parity.length}项双端齐全` },
  ];
  const failures = checklist.filter((c) => !c.pass).map((c) => c.key);
  return {
    ok: true as const, width, breakpoint: bp, label_zh: spec.label_zh,
    columns: spec.columns, touch_min_px: touchRequired,
    font_min_px: spec.font_min_px,
    breakpoints: RESPONSIVE_BREAKPOINTS.map((b) => ({ ...b })),
    checklist, parity, parity_count: parity.length,
    failures, verdict: failures.length === 0 ? "pass" : "fail",
    summary_zh: failures.length === 0
      ? `${spec.label_zh}端响应式验收通过 · ${parity.length}项功能双端对等`
      : `${spec.label_zh}端响应式验收未过：${failures.join("、")}`,
    price: null, purchasable: false, sellable: 0 as const,
  };
}
