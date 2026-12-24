// Cockpit register entry core — 注册入口 + 严格校验 (James
// 2026-12-15 鉴权方向 OAuth 优先; 2026-12-23 用户仓定版:
// 注册自动建免费仓、付费自动升级付费仓, 真建仓等 James
// 点头; 主动删号保留 30 天可恢复; 基础免费、高级默认关;
// 凭证值永不进聊天/文件/日志). Pure logic, no bindings, no
// real account or warehouse creation. Facade is NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance. Not deployed.
export const REGISTER_STEP_IDS = [
  "create-account", "verify-identity", "free-warehouse",
  "enter-cockpit",
] as const;
export type RegisterStepId = (typeof REGISTER_STEP_IDS)[number];

export const REGISTER_STEP_LABELS_ZH: Record<RegisterStepId, string> = {
  "create-account": "创建账号",
  "verify-identity": "验证身份",
  "free-warehouse": "免费仓自动建",
  "enter-cockpit": "进入驾驶舱",
};

export const REGISTER_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  columns_min: 1, columns_max: 4,
  password_min_length_min: 8, password_min_length_max: 64,
} as const;

/** 主动删号保留天数 (James 2026-12-23 定版, 钉死不冒充). */
export const REGISTER_DELETION_RECOVERY_DAYS = 30;

export interface RegisterStepEntry {
  id: string;
  label_zh: string;
  available: boolean;
  badge_count: number;
}

export interface RegisterEntryClaim {
  enabled: boolean;
  primary_method: string;
  steps: RegisterStepEntry[];
  auto_free_warehouse_on_register: boolean;
  paid_upgrade_auto: boolean;
  warehouse_created: boolean;
  real_creation_requires_james_nod: boolean;
  show_terms: boolean;
  agree_terms_required: boolean;
  terms_version: string;
  password_min_length: number;
  credential_in_chat: boolean;
  deletion_recovery_days: number;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface RegisterEntryVerdict {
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
  "enabled", "primary_method", "steps",
  "auto_free_warehouse_on_register", "paid_upgrade_auto",
  "warehouse_created", "real_creation_requires_james_nod",
  "show_terms", "agree_terms_required", "terms_version",
  "password_min_length", "credential_in_chat",
  "deletion_recovery_days", "columns",
  "facade_ready", "accepted", "purchasable", "price",
]);
const ENTRY_KEYS = new Set([
  "id", "label_zh", "available", "badge_count",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

function checkKeys(
  rec: Record<string, unknown>,
  allowed: Set<string>,
  defects: string[],
  prefix: string,
): void {
  const seen = new Set<string>();
  for (const k of Object.keys(rec)) {
    const folded = foldKey(k);
    if (k !== folded || !allowed.has(k)) defects.push(`${prefix}bad-key:${k}`);
    if (seen.has(folded)) defects.push(`${prefix}dup-key:${folded}`);
    seen.add(folded);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`${prefix}missing:${k}`);
  }
}

/** 严格校验注册入口声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 条目级同严); enabled/show_terms
 *  严格 boolean; primary_method 恒 "oauth" (OAuth 优先);
 *  steps 恰四步顺序/中文标签钉死, available 严格 boolean 且
 *  创建账号恒可用, badge_count 整数 0..999;
 *  auto_free_warehouse_on_register/paid_upgrade_auto 恒严格
 *  true (注册自动建免费仓、付费自动升级定版, 声称手动拒);
 *  warehouse_created 恒严格 false (真建仓未点头, 冒充已建拒);
 *  real_creation_requires_james_nod 恒严格 true;
 *  agree_terms_required 恒严格 true (不勾条款冒充可注册拒),
 *  terms_version 恒 v<数字> 模式; password_min_length 整数
 *  8..64; credential_in_chat 恒严格 false;
 *  deletion_recovery_days 恒 30; columns 整数 1..4;
 *  字符串数/NaN/Infinity/boolean 冒充数拒;
 *  facade_ready/accepted/purchasable 恒严格 false; price 恒
 *  null. Fail-closed, 不抛错. */
export function validateRegisterEntryClaim(
  input: unknown,
): RegisterEntryVerdict {
  const defects: string[] = [];
  const done = (): RegisterEntryVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const rec = input as Record<string, unknown>;
  checkKeys(rec, ALLOWED_KEYS, defects, "");
  for (const k of ["enabled", "show_terms"]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("primary_method" in rec && rec.primary_method !== "oauth") {
    defects.push("primary-method-not-oauth");
  }
  const pinnedTrue: Array<[string, string]> = [
    ["auto_free_warehouse_on_register", "auto-free-warehouse-denied"],
    ["paid_upgrade_auto", "paid-upgrade-auto-denied"],
    ["real_creation_requires_james_nod", "james-nod-gate-denied"],
    ["agree_terms_required", "agree-terms-not-required"],
  ];
  for (const [k, defect] of pinnedTrue) {
    if (k in rec && rec[k] !== true) defects.push(defect);
  }
  if ("warehouse_created" in rec && rec.warehouse_created !== false) {
    defects.push("warehouse-created-claimed");
  }
  if ("credential_in_chat" in rec && rec.credential_in_chat !== false) {
    defects.push("credential-in-chat-claimed");
  }
  if ("terms_version" in rec) {
    const v = rec.terms_version;
    if (typeof v !== "string" || !/^v[0-9]+(\.[0-9]+)?$/.test(v)) {
      defects.push("terms-version-invalid");
    }
  }
  if ("password_min_length" in rec) {
    const v = rec.password_min_length;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < REGISTER_ENTRY_LIMITS.password_min_length_min ||
        v > REGISTER_ENTRY_LIMITS.password_min_length_max) {
      defects.push("password-min-length-out-of-range");
    }
  }
  if ("deletion_recovery_days" in rec &&
      rec.deletion_recovery_days !== REGISTER_DELETION_RECOVERY_DAYS) {
    defects.push("deletion-recovery-days-not-30");
  }
  if ("columns" in rec) {
    const v = rec.columns;
    if (!isFiniteNumber(v) || !Number.isInteger(v) ||
        v < REGISTER_ENTRY_LIMITS.columns_min ||
        v > REGISTER_ENTRY_LIMITS.columns_max) {
      defects.push("columns-out-of-range");
    }
  }
  if ("steps" in rec) {
    const steps = rec.steps;
    if (!Array.isArray(steps) || steps.length !== REGISTER_STEP_IDS.length) {
      defects.push("steps-not-four");
    } else {
      steps.forEach((entry, i) => {
        const wantId = REGISTER_STEP_IDS[i];
        if (typeof entry !== "object" || entry === null ||
            Array.isArray(entry)) {
          defects.push(`entry-not-object:${i}`);
          return;
        }
        const e = entry as Record<string, unknown>;
        checkKeys(e, ENTRY_KEYS, defects, `entry${i}-`);
        if ("id" in e && e.id !== wantId) {
          defects.push(`entry-id-mismatch:${i}`);
        }
        if ("label_zh" in e &&
            e.label_zh !== REGISTER_STEP_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("available" in e && typeof e.available !== "boolean") {
          defects.push(`available-not-boolean:${i}`);
        }
        if (wantId === "create-account" && e.available === false) {
          defects.push("create-account-unavailable");
        }
        if ("badge_count" in e) {
          const v = e.badge_count;
          if (!isFiniteNumber(v) || !Number.isInteger(v) ||
              v < REGISTER_ENTRY_LIMITS.badge_count_min ||
              v > REGISTER_ENTRY_LIMITS.badge_count_max) {
            defects.push(`badge-count-out-of-range:${i}`);
          }
        }
      });
    }
  }
  if ("facade_ready" in rec && rec.facade_ready !== false) {
    defects.push("facade-claimed-ready");
  }
  if ("accepted" in rec && rec.accepted !== false) {
    defects.push("accepted-claimed");
  }
  if ("purchasable" in rec && rec.purchasable !== false) {
    defects.push("purchasable-claimed");
  }
  if ("price" in rec && rec.price !== null) {
    defects.push("price-claimed");
  }
  return done();
}

/** 当前默认声明: OAuth 主入口, 创建账号/验证身份可用, 免费仓
 *  自动建与进入驾驶舱灰置待真建仓点头, 条款必勾, 示例数字
 *  不冒充真数 badge 恒 0 起. */
export function currentRegisterEntryClaim(): RegisterEntryClaim {
  return {
    enabled: true,
    primary_method: "oauth",
    steps: REGISTER_STEP_IDS.map((id) => ({
      id,
      label_zh: REGISTER_STEP_LABELS_ZH[id],
      available: id === "create-account" || id === "verify-identity",
      badge_count: 0,
    })),
    auto_free_warehouse_on_register: true,
    paid_upgrade_auto: true,
    warehouse_created: false,
    real_creation_requires_james_nod: true,
    show_terms: true,
    agree_terms_required: true,
    terms_version: "v1",
    password_min_length: 8,
    credential_in_chat: false,
    deletion_recovery_days: REGISTER_DELETION_RECOVERY_DAYS,
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

/** 注册入口布局: 合法且 enabled 时按列切分可用步骤 id 行
 *  (未开通步骤不冒充可点); 不合法/disabled 返回空数组. */
export function registerEntryLayout(claim: unknown): string[][] {
  if (!validateRegisterEntryClaim(claim).ok) return [];
  const c = claim as RegisterEntryClaim;
  if (!c.enabled) return [];
  const usable = c.steps.filter((s) => s.available);
  const rows: string[][] = [];
  for (let i = 0; i < usable.length; i += c.columns) {
    rows.push(usable.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 注册入口摘要: 合法启用才出自动建仓/未真建串, 非法空串. */
export function registerEntrySummary(claim: unknown): string {
  if (!validateRegisterEntryClaim(claim).ok) return "";
  const c = claim as RegisterEntryClaim;
  if (!c.enabled) return "";
  return "注册入口 · OAuth优先 · 注册自动建免费仓" +
    " · 真建仓待点头 · 删号30天可恢复";
}

/** 规划注册入口: opts 精确键集严格校验, reducedMotion 关面.
 *  非法返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitRegisterEntry(opts: {
  showTerms?: boolean; termsVersion?: string;
  passwordMinLength?: number; columns?: number;
  reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "showTerms", "termsVersion", "passwordMinLength", "columns",
    "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  for (const k of ["showTerms", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: RegisterEntryClaim = {
    ...currentRegisterEntryClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.showTerms !== undefined
      ? { show_terms: opts.showTerms } : {}),
    ...(opts.termsVersion !== undefined
      ? { terms_version: opts.termsVersion } : {}),
    ...(opts.passwordMinLength !== undefined
      ? { password_min_length: opts.passwordMinLength } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
  };
  const verdict = validateRegisterEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: registerEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? registerEntrySummary(claim)
      : "注册入口静止（减少动态）",
  };
}
