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
  sellable: 0;
  defects: string[];
}

// own-face 快照: 只认自有可枚举数据描述符, 单次读值. 继承字段读
// 缺席 (不能冒充声明), accessor 具名拒且零调用, hidden/symbol 键
// 整单拒. 校验/css/label/plan 共用同一快照, 不再回读原对象.
function ownSnapshot(input: object): {
  fields: Map<string, unknown>; defects: string[];
} {
  const fields = new Map<string, unknown>();
  const defects: string[] = [];
  for (const k of Reflect.ownKeys(input)) {
    if (typeof k === "symbol") { defects.push("symbol-key"); continue; }
    const d = Object.getOwnPropertyDescriptor(input, k);
    if (!d) continue;
    if (!d.enumerable) { defects.push(`hidden-key:${k}`); continue; }
    if (!("value" in d)) { defects.push(`accessor-key:${k}`); continue; }
    fields.set(k, d.value);
  }
  return { fields, defects };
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
function snapshotConcentrationClaim(input: unknown): {
  verdict: ConcentrationVerdict; claim: ConcentrationClaim | null;
} {
  const defects: string[] = [];
  const done = (claim: ConcentrationClaim | null = null) => ({
    verdict: {
      ok: defects.length === 0,
      facade_ready: false as const,
      sellable: 0 as const,
      defects,
    },
    claim: defects.length === 0 ? claim : null,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const proto = Object.getPrototypeOf(input);
  if (proto !== Object.prototype && proto !== null) {
    defects.push("not-plain-object");
    return done();
  }
  const snap = ownSnapshot(input);
  defects.push(...snap.defects);
  const rec = Object.fromEntries(snap.fields) as Record<string, unknown>;
  const seen = new Set<string>();
  for (const k of snap.fields.keys()) {
    const folded = foldKey(k);
    if (k !== folded || !ALLOWED_KEYS.has(k)) defects.push(`bad-key:${k}`);
    if (seen.has(folded)) defects.push(`dup-key:${folded}`);
    seen.add(folded);
  }
  for (const k of ALLOWED_KEYS) {
    if (!snap.fields.has(k)) defects.push(`missing:${k}`);
  }
  if (snap.fields.has("enabled") && typeof rec.enabled !== "boolean") {
    defects.push("enabled-not-boolean");
  }
  if (snap.fields.has("show_label") && typeof rec.show_label !== "boolean") {
    defects.push("show_label-not-boolean");
  }
  let concentrationOk = false;
  if (snap.fields.has("concentration")) {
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
  if (snap.fields.has("step")) {
    const v = rec.step;
    if (!isFiniteNumber(v) ||
        !(CONCENTRATION_STEPS as readonly number[]).includes(v)) {
      defects.push("step-not-allowed");
    } else if (concentrationOk &&
        (rec.concentration as number) % v !== 0) {
      defects.push("concentration-off-step");
    }
  }
  if (snap.fields.has("unit") && rec.unit !== "%") defects.push("unit-not-percent");
  if (snap.fields.has("apply_to") &&
      !(CONCENTRATION_TARGETS as readonly string[]).includes(rec.apply_to as string)) {
    defects.push("apply_to-not-allowed");
  }
  if (snap.fields.has("facade_ready") && rec.facade_ready !== false) defects.push("facade-claimed-ready");
  if (snap.fields.has("accepted") && rec.accepted !== false) defects.push("accepted-claimed");
  if (snap.fields.has("price") && rec.price !== null) defects.push("price-claimed");
  return done(rec as unknown as ConcentrationClaim);
}

export function validateConcentrationClaim(
  input: unknown,
): ConcentrationVerdict {
  return snapshotConcentrationClaim(input).verdict;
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
  const c = snapshotConcentrationClaim(claim).claim;
  if (!c || !c.enabled) return "";
  return `--cockpit-concentration:${c.concentration}%;` +
    `--cockpit-concentration-alpha:${(c.concentration / 100).toFixed(4)}`;
}

/** 浓度标签: show_label 关或非法/disabled 返回空串. */
export function concentrationLabel(claim: unknown): string {
  const c = snapshotConcentrationClaim(claim).claim;
  if (!c || !c.enabled || !c.show_label) return "";
  return `浓度 ${c.concentration}%`;
}

export function planCockpitConcentration(opts: {
  concentration?: number; step?: number; applyTo?: string;
  showLabel?: boolean; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) => ({
    ok: false as const, reason, facade_ready: false as const,
    sellable: 0 as const, price: null,
  });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "concentration", "step", "applyTo", "showLabel", "reducedMotion",
  ]);
  const snap = ownSnapshot(opts);
  if (snap.defects.length > 0) return fail(snap.defects[0]);
  for (const k of snap.fields.keys()) {
    // camelCase 合法键只比小写折叠形, 同形字/零宽/全角仍被挡
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  const o = Object.fromEntries(snap.fields) as typeof opts;
  if (o.reducedMotion !== undefined && typeof o.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: ConcentrationClaim = {
    ...currentConcentrationClaim(),
    ...(o.concentration !== undefined ? { concentration: o.concentration } : {}),
    ...(o.step !== undefined ? { step: o.step } : {}),
    ...(o.applyTo !== undefined ? { apply_to: o.applyTo } : {}),
    ...(o.showLabel !== undefined ? { show_label: o.showLabel } : {}),
  };
  const verdict = validateConcentrationClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const, claim, css: concentrationCssVars(claim),
    label: concentrationLabel(claim),
    facade_ready: false as const, accepted: false as const,
    sellable: 0 as const, price: null, purchasable: false,
    summary_zh: `浓度 ${claim.concentration}% · 步进 ${claim.step} · 作用于 ${claim.apply_to}`,
  };
}
