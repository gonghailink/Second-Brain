// Cockpit code pair core — 配对码面 + 严格校验 (James
// 2026-12-15 鉴权定版: OAuth 主路/Token 公共开发者副路双轨
// OAuth 优先, scope 只读起步唯一 mcp:read、白名单五件;
// 2026-12-23 四档互联台数数值灵活配置不写死; 凭证值永不进
// 聊天/文件/日志, 本面恒不存不显凭证值、原始指纹与配对码值).
// 本核管配对码: 配对码总览/生成配对码/输入配对码/配对码记录四节,
// 与 pairing-entry (配对入口)、scan-pair (扫码配对)、add-device
// (添加动作)、device-entry (入口/上限)、trusted-device (信任关系)
// 分工, 未登录占位不冒充可配对, 示例计数不冒充真数, 配对码恒须
// 用户验证/双端确认与尝试限速、恒单次使用且有期限, 配对成功
// 恒不自动永久信任, 无相机时手动输码为扫码的兜底路. Pure logic, no bindings, no credential
// handling. Facade NOT finished: facade_ready pinned strictly
// false — 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance / James pricing.
// Not deployed.
export const CODE_PAIR_SECTION_IDS = [
  "code-overview", "generate-code", "enter-code", "code-history",
] as const;
export type CodePairSectionId =
  (typeof CODE_PAIR_SECTION_IDS)[number];
export const CODE_PAIR_SECTION_LABELS_ZH:
  Record<CodePairSectionId, string> = {
  "code-overview": "配对码总览",
  "generate-code": "生成配对码",
  "enter-code": "输入配对码",
  "code-history": "配对码记录",
};
export const CODE_PAIR_SCOPES = ["mcp:read"] as const;
export const CODE_PAIR_TIERS =
  ["free", "entry", "mid", "high"] as const;
export const CODE_PAIR_LIMITS = {
  whitelist_tool_count_min: 0, whitelist_tool_count_max: 5,
  badge_count_min: 0, badge_count_max: 999,
  count_min: 0, count_max: 999,
  max_devices_min: 1, max_devices_max: 999,
  code_ttl_minutes_min: 1, code_ttl_minutes_max: 60,
  code_length_min: 6, code_length_max: 12,
  max_attempts_min: 1, max_attempts_max: 10,
  columns_min: 1, columns_max: 4,
} as const;

export interface CodePairSectionEntry {
  id: string; label_zh: string; badge_count: number; locked: boolean;
}
export interface CodePairClaim {
  enabled: boolean;
  primary_method: string;
  signed_in: boolean;
  tier: string;
  active_section: string;
  sections: CodePairSectionEntry[];
  scopes: string[];
  whitelist_tool_count: number;
  write_scope_enabled: boolean;
  stores_credential_value: boolean;
  shows_credential_value: boolean;
  stores_raw_fingerprint: boolean;
  stores_pairing_code: boolean;
  shows_pairing_code: boolean;
  configurable: boolean;
  rate_limit_required: boolean;
  user_verification_required: boolean;
  both_sides_confirmation_required: boolean;
  code_single_use: boolean;
  auto_trust_on_code: boolean;
  permanent_trust: boolean;
  device_count: number;
  max_devices: number;
  pending_code_count: number;
  code_paired_device_count: number;
  failed_code_count: number;
  code_ttl_minutes: number;
  code_length: number;
  max_attempts: number;
  code_pair_available: boolean;
  generate_available: boolean;
  enter_available: boolean;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}
export interface CodePairVerdict {
  ok: boolean; facade_ready: false; defects: string[];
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
  "enabled", "primary_method", "signed_in", "tier", "active_section",
  "sections", "scopes", "whitelist_tool_count", "write_scope_enabled",
  "stores_credential_value", "shows_credential_value",
  "stores_raw_fingerprint", "stores_pairing_code", "shows_pairing_code",
  "configurable", "rate_limit_required", "user_verification_required",
  "both_sides_confirmation_required", "code_single_use",
  "auto_trust_on_code", "permanent_trust", "device_count", "max_devices",
  "pending_code_count", "code_paired_device_count", "failed_code_count",
  "code_ttl_minutes", "code_length", "max_attempts",
  "code_pair_available", "generate_available", "enter_available", "columns",
  "facade_ready", "accepted", "purchasable", "price",
]);
const ENTRY_KEYS = new Set(["id", "label_zh", "badge_count", "locked"]);
function isPlainObject(v: unknown): v is Record<string, unknown> {
  if (typeof v !== "object" || v === null || Array.isArray(v)) return false;
  const proto = Object.getPrototypeOf(v);
  return proto === Object.prototype || proto === null;
}
function isIntIn(v: unknown, min: number, max: number): v is number {
  return typeof v === "number" && Number.isFinite(v) &&
    Number.isInteger(v) && v >= min && v <= max;
}
function checkKeys(rec: Record<string, unknown>, allowed: Set<string>,
  defects: string[], prefix: string): void {
  if (Object.getOwnPropertySymbols(rec).length > 0) {
    defects.push(`${prefix}symbol-key`);
  }
  const seen = new Set<string>();
  for (const k of Object.keys(rec)) {
    const folded = foldKey(k);
    if (seen.has(folded)) defects.push(`${prefix}duplicate-key:${folded}`);
    seen.add(folded);
    if (!allowed.has(k)) defects.push(`${prefix}unknown-key:${k}`);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing-key:${k}`);
  }
}

export function validateCodePairClaim(
  input: unknown): CodePairVerdict {
  const defects: string[] = [];
  if (!isPlainObject(input)) {
    return { ok: false, facade_ready: false, defects: ["not-object"] };
  }
  checkKeys(input, ALLOWED_KEYS, defects, "");
  const boolKeys = [
    "enabled", "signed_in", "write_scope_enabled",
    "stores_credential_value", "shows_credential_value",
    "stores_raw_fingerprint", "stores_pairing_code", "shows_pairing_code",
    "configurable", "rate_limit_required", "user_verification_required",
    "both_sides_confirmation_required", "code_single_use",
    "auto_trust_on_code", "permanent_trust", "code_pair_available",
    "generate_available", "enter_available", "facade_ready", "accepted",
    "purchasable",
  ] as const;
  for (const k of boolKeys) {
    if (typeof input[k] !== "boolean") defects.push(`non-boolean:${k}`);
  }
  // 鉴权钉死: OAuth 主路, scope 只读起步恰 mcp:read, 白名单五件封顶
  if (input.primary_method !== "oauth") defects.push("primary-not-oauth");
  if (!Array.isArray(input.scopes) || input.scopes.length !== 1 ||
      input.scopes[0] !== "mcp:read") defects.push("scopes-not-read-only");
  if (!isIntIn(input.whitelist_tool_count,
      CODE_PAIR_LIMITS.whitelist_tool_count_min,
      CODE_PAIR_LIMITS.whitelist_tool_count_max)) {
    defects.push("whitelist-tool-count-out-of-range");
  }
  if (!(CODE_PAIR_TIERS as readonly string[])
      .includes(input.tier as string)) defects.push("unknown-tier");
  // 恒严格 false: 写权限/凭证指纹配对码值存显/自动永久信任不冒充
  for (const k of ["write_scope_enabled", "stores_credential_value",
    "shows_credential_value", "stores_raw_fingerprint",
    "stores_pairing_code", "shows_pairing_code", "auto_trust_on_code",
    "permanent_trust", "facade_ready", "accepted",
    "purchasable"] as const) {
    if (input[k] !== false) defects.push(`must-be-false:${k}`);
  }
  if (input.price !== null) defects.push("price-not-null");
  // 恒严格 true: 数值可配置/尝试限速/用户验证/双端确认/配对码单次
  for (const k of ["configurable", "rate_limit_required", "user_verification_required",
    "both_sides_confirmation_required",
    "code_single_use"] as const) {
    if (input[k] !== true) defects.push(`must-be-true:${k}`);
  }
  const L = CODE_PAIR_LIMITS;
  const intRanges: Array<[string, number, number]> = [
    ["device_count", L.count_min, L.count_max],
    ["max_devices", L.max_devices_min, L.max_devices_max],
    ["pending_code_count", L.count_min, L.count_max],
    ["code_paired_device_count", L.count_min, L.count_max],
    ["failed_code_count", L.count_min, L.count_max],
    ["code_ttl_minutes", L.code_ttl_minutes_min,
      L.code_ttl_minutes_max],
    ["code_length", L.code_length_min, L.code_length_max],
    ["max_attempts", L.max_attempts_min, L.max_attempts_max],
    ["columns", L.columns_min, L.columns_max],
  ];
  for (const [k, lo, hi] of intRanges) {
    if (!isIntIn(input[k], lo, hi)) defects.push(`int-out-of-range:${k}`);
  }
  const signedIn = input.signed_in === true;
  const device = input.device_count as number;
  const maxDevices = input.max_devices as number;
  const pending = input.pending_code_count as number;
  const paired = input.code_paired_device_count as number;
  if (isIntIn(device, L.count_min, L.count_max) &&
      isIntIn(maxDevices, L.max_devices_min, L.max_devices_max) &&
      device > maxDevices) defects.push("device-over-max");
  if (isIntIn(paired, L.count_min, L.count_max) &&
      isIntIn(device, L.count_min, L.count_max) &&
      paired > device) defects.push("paired-over-device");
  if (!signedIn) {
    // 访客不冒充: free 档, 计数恒 0, 配对码三法恒不可用
    if (input.tier !== "free") defects.push("guest-tier-not-free");
    for (const k of ["device_count", "pending_code_count",
      "code_paired_device_count", "failed_code_count"] as const) {
      if (input[k] !== 0) defects.push(`guest-count-nonzero:${k}`);
    }
    for (const k of ["code_pair_available", "generate_available",
      "enter_available"] as const) {
      if (input[k] !== false) defects.push(`guest-available:${k}`);
    }
    if (input.active_section !== "code-overview") {
      defects.push("guest-active-not-overview");
    }
  } else {
    if (isIntIn(device, L.count_min, L.count_max) && device < 1) {
      defects.push("signed-in-no-device");
    }
    // 配对码可用恒等价已登录且未达上限; 生成/输入恒须配对码可用
    const expectAvailable = isIntIn(device, L.count_min, L.count_max) &&
      isIntIn(maxDevices, L.max_devices_min, L.max_devices_max) &&
      device < maxDevices;
    if (typeof input.code_pair_available === "boolean" &&
        input.code_pair_available !== expectAvailable) {
      defects.push("code-pair-available-mismatch");
    }
    if (input.generate_available === true &&
        input.code_pair_available !== true) {
      defects.push("generate-without-code-pair");
    }
    if (input.enter_available === true &&
        input.code_pair_available !== true) {
      defects.push("enter-without-code-pair");
    }
    // 有待配对码恒输入可用, 不冒充挂着却无路可走
    if (isIntIn(pending, L.count_min, L.count_max) && pending > 0 &&
        input.enter_available !== true) {
      defects.push("pending-without-enter");
    }
  }
  // 四节钉死: 顺序/中文标签不可改, 总览恒未锁定
  if (!Array.isArray(input.sections) ||
      input.sections.length !== CODE_PAIR_SECTION_IDS.length) {
    defects.push("sections-length");
  } else {
    input.sections.forEach((entry, i) => {
      const wantId = CODE_PAIR_SECTION_IDS[i];
      if (!isPlainObject(entry)) {
        defects.push(`section-not-object:${i}`); return;
      }
      checkKeys(entry, ENTRY_KEYS, defects, `section${i}:`);
      if (entry.id !== wantId) defects.push(`section-id:${i}`);
      if (entry.label_zh !== CODE_PAIR_SECTION_LABELS_ZH[wantId]) {
        defects.push(`section-label:${i}`);
      }
      if (!isIntIn(entry.badge_count, L.badge_count_min,
          L.badge_count_max)) defects.push(`section-badge:${i}`);
      if (typeof entry.locked !== "boolean") {
        defects.push(`section-locked-non-boolean:${i}`);
      }
      if (i === 0 && entry.locked !== false) {
        defects.push("overview-locked");
      }
      if (!signedIn && i > 0 && entry.locked !== true) {
        defects.push(`guest-section-unlocked:${i}`);
      }
    });
    const active = input.sections.find(
      (e) => isPlainObject(e) && e.id === input.active_section);
    if (!(CODE_PAIR_SECTION_IDS as readonly string[])
        .includes(input.active_section as string)) {
      defects.push("unknown-active-section");
    } else if (isPlainObject(active) && active.locked === true) {
      defects.push("active-section-locked");
    }
  }
  return { ok: defects.length === 0, facade_ready: false, defects };
}

export function currentCodePairClaim(): CodePairClaim {
  return {
    enabled: true,
    primary_method: "oauth",
    signed_in: false,
    tier: "free",
    active_section: "code-overview",
    sections: CODE_PAIR_SECTION_IDS.map((id, i) => ({
      id, label_zh: CODE_PAIR_SECTION_LABELS_ZH[id],
      badge_count: 0, locked: i > 0,
    })),
    scopes: ["mcp:read"],
    whitelist_tool_count: 5,
    write_scope_enabled: false,
    stores_credential_value: false,
    shows_credential_value: false,
    stores_raw_fingerprint: false,
    stores_pairing_code: false,
    shows_pairing_code: false,
    configurable: true,
    rate_limit_required: true,
    user_verification_required: true,
    both_sides_confirmation_required: true,
    code_single_use: true,
    auto_trust_on_code: false,
    permanent_trust: false,
    device_count: 0,
    max_devices: 2,
    pending_code_count: 0,
    code_paired_device_count: 0,
    failed_code_count: 0,
    code_ttl_minutes: 10,
    code_length: 8,
    max_attempts: 5,
    code_pair_available: false,
    generate_available: false,
    enter_available: false,
    columns: 2,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

export function codePairLayout(claim: unknown): string[][] {
  if (!validateCodePairClaim(claim).ok) return [];
  const c = claim as CodePairClaim;
  if (!c.enabled) return [];
  const open = c.sections.filter((s) => !s.locked).map((s) => s.id);
  const rows: string[][] = [];
  for (let i = 0; i < open.length; i += c.columns) {
    rows.push(open.slice(i, i + c.columns));
  }
  return rows;
}

export function codePairSummary(claim: unknown): string {
  if (!validateCodePairClaim(claim).ok) return "";
  const c = claim as CodePairClaim;
  if (!c.enabled) return "";
  if (!c.signed_in) return "暂无可配对设备 · 登录后输码配对";
  const base = `设备 ${c.device_count}/${c.max_devices} · ` +
    `已输码配对 ${c.code_paired_device_count} · 待配对 ${c.pending_code_count}`;
  return c.code_pair_available ? `${base} · 可生成或输入配对码`
    : `${base} · 已达设备上限`;
}

const PLAN_KEYS = new Set(["signedIn", "tier", "activeSection",
  "maxDevices", "codeTtlMinutes", "codeLength", "columns",
  "reducedMotion"]);
export function planCockpitCodePair(opts: {
  signedIn?: boolean; tier?: string; activeSection?: string;
  maxDevices?: number; codeTtlMinutes?: number; codeLength?: number;
  columns?: number; reducedMotion?: boolean;
} = {}): CodePairClaim {
  if (!isPlainObject(opts)) throw new Error("plan-opts-not-object");
  for (const k of Object.keys(opts)) {
    if (!PLAN_KEYS.has(k)) throw new Error(`plan-unknown-key:${k}`);
  }
  if (Object.getOwnPropertySymbols(opts).length > 0) {
    throw new Error("plan-symbol-key");
  }
  const claim = currentCodePairClaim();
  if (opts.reducedMotion === true) { claim.enabled = false; return claim; }
  if (opts.maxDevices !== undefined) {
    if (!isIntIn(opts.maxDevices, CODE_PAIR_LIMITS.max_devices_min,
        CODE_PAIR_LIMITS.max_devices_max)) {
      throw new Error("plan-max-devices-out-of-range");
    }
    claim.max_devices = opts.maxDevices;
  }
  if (opts.codeTtlMinutes !== undefined) {
    if (!isIntIn(opts.codeTtlMinutes,
        CODE_PAIR_LIMITS.code_ttl_minutes_min,
        CODE_PAIR_LIMITS.code_ttl_minutes_max)) {
      throw new Error("plan-ttl-out-of-range");
    }
    claim.code_ttl_minutes = opts.codeTtlMinutes;
  }
  if (opts.codeLength !== undefined) {
    if (!isIntIn(opts.codeLength, CODE_PAIR_LIMITS.code_length_min,
        CODE_PAIR_LIMITS.code_length_max)) {
      throw new Error("plan-code-length-out-of-range");
    }
    claim.code_length = opts.codeLength;
  }
  if (opts.columns !== undefined) {
    if (!isIntIn(opts.columns, CODE_PAIR_LIMITS.columns_min,
        CODE_PAIR_LIMITS.columns_max)) {
      throw new Error("plan-columns-out-of-range");
    }
    claim.columns = opts.columns;
  }
  if (opts.signedIn === true) {
    claim.signed_in = true;
    claim.tier = opts.tier ?? "entry";
    claim.device_count = 1;
    claim.code_paired_device_count = 1;
    claim.sections = claim.sections.map((s) => ({ ...s, locked: false }));
    const available = claim.device_count < claim.max_devices;
    claim.code_pair_available = available;
    claim.generate_available = available;
    claim.enter_available = available;
    if (opts.activeSection !== undefined) {
      claim.active_section = opts.activeSection;
    }
  }
  const verdict = validateCodePairClaim(claim);
  if (!verdict.ok) throw new Error(`plan-invalid:${verdict.defects[0]}`);
  return claim;
}
