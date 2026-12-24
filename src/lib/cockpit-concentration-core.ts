// Cockpit concentration core — 界面浓度滑杆 + 严格校验 (2026-12-24
// 最新界面: 设置显示六模板 Crystal 默认, 浓度 100% 用户自调).
// Pure logic, no bindings. Facade NOT finished: facade_ready pinned
// strictly false — 未完成不冒充. accepted=false, price=null until
// Commander acceptance / James pricing.
export const CONCENTRATION_STEPS = [1, 5, 10] as const;
export const CONCENTRATION_TARGETS = [
  "all", "charts", "panels", "background",
] as const;
export type ConcentrationTarget = (typeof CONCENTRATION_TARGETS)[number];

export const CONCENTRATION_LIMITS = {
  concentration_min: 0, concentration_max: 100,
} as const;

export interface ConcentrationClaim {
  enabled: boolean;
  concentration: number;
  step: number;
  unit: string;
  apply_to: string;
  show_label: boolean;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface ConcentrationVerdict {
  ok: boolean;
  facade_ready: false;
  defects: string[];
}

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
  "enabled", "concentration", "step", "unit", "apply_to",
  "show_label", "facade_ready", "accepted", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** 严格校验: 精确键集 (多余/缺失/同形字含西里尔т·ԁ/零宽/全角
 *  伪装键拒, 折叠查重); enabled/show_label 严格 boolean;
 *  concentration 整数 0..100 (字符串数/NaN/Infinity/boolean/小数
 *  冒充拒), enabled 时不许为 0 (开了却全透冒充已显示);
 *  step 白名单 1/5/10 且 concentration 须为 step 整数倍 (滑杆
 *  档位对版); unit 恒 "%"; apply_to 四值白名单;
 *  facade_ready/accepted 恒严格 false; price 恒 null.
 *  Fail-closed, 不抛错. */
export function validateConcentrationClaim(input: unknown): ConcentrationVerdict {
  const defects: string[] = [];
  const done = (): ConcentrationVerdict => ({
    ok: defects.length === 0, facade_ready: false, defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const rec = input as Record<string, unknown>;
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
  if ("show_label" in rec && typeof rec.show_label !== "boolean") {
    defects.push("show_label-not-boolean");
  }
  let concentrationOk = false;
  if ("concentration" in rec) {
    const v = rec.concentration;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < CONCENTRATION_LIMITS.concentration_min ||
        v > CONCENTRATION_LIMITS.concentration_max) {
      defects.push("concentration-out-of-range");
    } else {
      concentrationOk = true;
      if (rec.enabled === true && v === 0) {
        defects.push("enabled-zero-concentration");
      }
    }
  }
  if ("step" in rec) {
    const v = rec.step;
    if (!isFiniteNumber(v) ||
        !(CONCENTRATION_STEPS as readonly number[]).includes(v)) {
      defects.push("step-not-allowed");
    } else if (concentrationOk &&
        (rec.concentration as number) % v !== 0) {
      defects.push("concentration-off-step");
    }
  }
  if ("unit" in rec && rec.unit !== "%") defects.push("unit-not-percent");
  if ("apply_to" in rec &&
      !(CONCENTRATION_TARGETS as readonly string[]).includes(rec.apply_to as string)) {
    defects.push("apply_to-not-allowed");
  }
  if ("facade_ready" in rec && rec.facade_ready !== false) defects.push("facade-claimed-ready");
  if ("accepted" in rec && rec.accepted !== false) defects.push("accepted-claimed");
  if ("price" in rec && rec.price !== null) defects.push("price-claimed");
  return done();
}

export function currentConcentrationClaim(): ConcentrationClaim {
  return {
    enabled: true, concentration: 100, step: 5, unit: "%",
    apply_to: "all", show_label: true,
    facade_ready: false, accepted: false, price: null,
  };
}

/** 浓度 CSS 变量: --cockpit-concentration 百分比 + alpha 系数.
 *  非法/disabled 返回空串 (fail-closed, 不假装已调浓度). */
export function concentrationCssVars(claim: unknown): string {
  if (!validateConcentrationClaim(claim).ok) return "";
  const c = claim as ConcentrationClaim;
  if (!c.enabled) return "";
  return `--cockpit-concentration:${c.concentration}%;` +
    `--cockpit-concentration-alpha:${(c.concentration / 100).toFixed(4)}`;
}

/** 浓度标签: show_label 关或非法/disabled 返回空串. */
export function concentrationLabel(claim: unknown): string {
  if (!validateConcentrationClaim(claim).ok) return "";
  const c = claim as ConcentrationClaim;
  if (!c.enabled || !c.show_label) return "";
  return `浓度 ${c.concentration}%`;
}

export function planCockpitConcentration(opts: {
  concentration?: number; step?: number; applyTo?: string;
  showLabel?: boolean; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "concentration", "step", "applyTo", "showLabel", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) return fail(`bad-key:${k}`);
  }
  if (opts.reducedMotion !== undefined && typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: ConcentrationClaim = {
    ...currentConcentrationClaim(),
    ...(opts.concentration !== undefined ? { concentration: opts.concentration } : {}),
    ...(opts.step !== undefined ? { step: opts.step } : {}),
    ...(opts.applyTo !== undefined ? { apply_to: opts.applyTo } : {}),
    ...(opts.showLabel !== undefined ? { show_label: opts.showLabel } : {}),
  };
  const verdict = validateConcentrationClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, css: concentrationCssVars(claim),
    label: concentrationLabel(claim),
    facade_ready: false as const, accepted: false as const,
    price: null, purchasable: false,
    summary_zh: `浓度 ${claim.concentration}% · 步进 ${claim.step} · 作用于 ${claim.apply_to}`,
  };
}
