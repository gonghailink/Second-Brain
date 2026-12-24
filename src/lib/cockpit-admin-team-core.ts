// Cockpit admin team core — 管理员团队面 + 严格校验
// (James 2026-12-23 奢侈又强大; 2026-12-24 最新界面左栏六分类
// 含团队账号; 管理员超集不设会员门, 团队对话管理员专有).
// Pure logic, no bindings. Facade is NOT finished: facade_ready
// pinned strictly false, any claim otherwise rejected — 未完成不冒充.
// accepted=false, price=null until Commander acceptance / James pricing.
// Not deployed.
export const ADMIN_TEAM_LIMITS = {
  admin_count_min: 0, admin_count_max: 999,
  seat_count_min: 0, seat_count_max: 999,
  online_admin_count_min: 0, online_admin_count_max: 999,
  panel_label_max_chars: 32,
} as const;

export interface AdminTeamClaim {
  enabled: boolean;
  panel_label_zh: string;
  admin_count: number;
  seat_count: number;
  online_admin_count: number;
  show_presence: boolean;
  membership_gate: boolean;
  team_dialogue_admin_only: boolean;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface AdminTeamVerdict {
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
  "enabled", "panel_label_zh", "admin_count", "seat_count",
  "online_admin_count", "show_presence", "membership_gate",
  "team_dialogue_admin_only", "facade_ready", "accepted",
  "purchasable", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** 严格校验一份管理员团队声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键一律拒, 折叠查重); enabled/
 *  show_presence 严格 boolean; admin/seat/online_admin 整数限内,
 *  字符串数/NaN/Infinity/boolean/小数冒充数拒; online_admin
 *  不得超过 admin, admin 不得超过 seat, 有席位时 admin 至少 1
 *  (有席无管理员不冒充); panel_label_zh 非空无首尾空白无控制
 *  字符 ≤32; membership_gate 恒严格 false (管理员超集不设会员
 *  门, 声称设门拒); team_dialogue_admin_only 恒严格 true
 *  (团队对话管理员专有, 声称开放拒); facade_ready/accepted/
 *  purchasable 恒严格 false; price 恒 null. Fail-closed, 不抛错. */
export function validateAdminTeamClaim(input: unknown): AdminTeamVerdict {
  const defects: string[] = [];
  const done = (): AdminTeamVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    defects,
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
  if ("show_presence" in rec && typeof rec.show_presence !== "boolean") {
    defects.push("show-presence-not-boolean");
  }
  const checkCount = (key: string, min: number, max: number): boolean => {
    if (!(key in rec)) return false;
    const v = rec[key];
    if (!isFiniteNumber(v) || !Number.isInteger(v) || v < min || v > max) {
      defects.push(`${key}-out-of-range`);
      return false;
    }
    return true;
  };
  const adminOk = checkCount("admin_count",
    ADMIN_TEAM_LIMITS.admin_count_min, ADMIN_TEAM_LIMITS.admin_count_max);
  const seatOk = checkCount("seat_count",
    ADMIN_TEAM_LIMITS.seat_count_min, ADMIN_TEAM_LIMITS.seat_count_max);
  const onlineOk = checkCount("online_admin_count",
    ADMIN_TEAM_LIMITS.online_admin_count_min,
    ADMIN_TEAM_LIMITS.online_admin_count_max);
  if (adminOk && onlineOk &&
      (rec.online_admin_count as number) > (rec.admin_count as number)) {
    defects.push("online-admin-exceeds-admin");
  }
  if (adminOk && seatOk &&
      (rec.admin_count as number) > (rec.seat_count as number)) {
    defects.push("admin-exceeds-seat");
  }
  if (adminOk && seatOk && (rec.seat_count as number) > 0 &&
      (rec.admin_count as number) < 1) {
    defects.push("admin-seats-without-admin");
  }
  if ("panel_label_zh" in rec) {
    const v = rec.panel_label_zh;
    if (typeof v !== "string" || v.length === 0 ||
        v.length > ADMIN_TEAM_LIMITS.panel_label_max_chars ||
        v !== v.trim() || /[\u0000-\u001f\u007f]/.test(v)) {
      defects.push("panel-label-zh-invalid");
    }
  }
  if ("membership_gate" in rec && rec.membership_gate !== false) {
    defects.push("membership-gate-claimed");
  }
  if ("team_dialogue_admin_only" in rec &&
      rec.team_dialogue_admin_only !== true) {
    defects.push("team-dialogue-not-admin-only");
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

/** 当前默认声明: 空席位占位, 示例不冒充真数. */
export function currentAdminTeamClaim(): AdminTeamClaim {
  return {
    enabled: true,
    panel_label_zh: "管理员团队",
    admin_count: 0,
    seat_count: 0,
    online_admin_count: 0,
    show_presence: true,
    membership_gate: false,
    team_dialogue_admin_only: true,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

/** 管理员团队摘要: 合法且 enabled 时返回管理员/席位/在线计数串;
 *  不合法/disabled 返回空串 fail-closed, 不假装有真数. */
export function adminTeamSummary(claim: unknown): string {
  if (!validateAdminTeamClaim(claim).ok) return "";
  const c = claim as AdminTeamClaim;
  if (!c.enabled) return "";
  return `${c.panel_label_zh} · 管理员 ${c.admin_count} · ` +
    `席位 ${c.seat_count} · 在线管理员 ${c.online_admin_count}`;
}

/** 规划管理员团队面: opts 精确键集严格校验, reducedMotion 关面.
 *  非法输入返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitAdminTeam(opts: {
  panelLabelZh?: string; adminCount?: number; seatCount?: number;
  onlineAdminCount?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "panelLabelZh", "adminCount", "seatCount", "onlineAdminCount",
    "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  if (opts.reducedMotion !== undefined &&
      typeof opts.reducedMotion !== "boolean") {
    return fail("reducedMotion-must-be-boolean");
  }
  const claim: AdminTeamClaim = {
    ...currentAdminTeamClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.panelLabelZh !== undefined
      ? { panel_label_zh: opts.panelLabelZh } : {}),
    ...(opts.adminCount !== undefined
      ? { admin_count: opts.adminCount } : {}),
    ...(opts.seatCount !== undefined
      ? { seat_count: opts.seatCount } : {}),
    ...(opts.onlineAdminCount !== undefined
      ? { online_admin_count: opts.onlineAdminCount } : {}),
  };
  const verdict = validateAdminTeamClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    summary: adminTeamSummary(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? adminTeamSummary(claim)
      : "管理员团队面静止（减少动态）",
  };
}
