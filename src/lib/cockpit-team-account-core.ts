// Cockpit team account core — 左栏「团队账号」分类 + 严格校验
// (James 2026-12-23 奢侈又强大; 2026-12-24 最新界面左栏六分类
// 含团队账号; 管理员超集不设会员门, 团队对话管理员专有).
// Pure logic, no bindings. Facade is NOT finished: facade_ready
// pinned strictly false, any claim otherwise rejected — 未完成不冒充.
// accepted=false, price=null until Commander acceptance / James pricing.
// Not deployed.
export const TEAM_ACCOUNT_LIMITS = {
  member_count_min: 0, member_count_max: 9999,
  online_count_min: 0, online_count_max: 9999,
  admin_count_min: 0, admin_count_max: 999,
  team_name_max_chars: 32,
} as const;

export interface TeamAccountClaim {
  enabled: boolean;
  team_name_zh: string;
  member_count: number;
  online_count: number;
  admin_count: number;
  show_avatars: boolean;
  facade_ready: boolean;
  accepted: boolean;
  price: number | null;
}

export interface TeamAccountVerdict {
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
  "enabled", "team_name_zh", "member_count", "online_count",
  "admin_count", "show_avatars", "facade_ready", "accepted", "price",
]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/** 严格校验一份团队账号声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ/零宽/全角伪装键一律拒, 折叠查重); enabled/show_avatars
 *  严格 boolean; member/online/admin 整数限内, 字符串数/NaN/
 *  Infinity/boolean 冒充数拒; online/admin 不得超过 member,
 *  有成员时 admin 至少 1 (团队无管理员不冒充); team_name_zh
 *  非空无首尾空白无控制字符 ≤32; facade_ready/accepted 恒
 *  严格 false; price 恒 null. Fail-closed, 不抛错. */
export function validateTeamAccountClaim(
  input: unknown,
): TeamAccountVerdict {
  const defects: string[] = [];
  const done = (): TeamAccountVerdict => ({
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
  if ("show_avatars" in rec && typeof rec.show_avatars !== "boolean") {
    defects.push("show-avatars-not-boolean");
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
  const memberOk = checkCount("member_count",
    TEAM_ACCOUNT_LIMITS.member_count_min,
    TEAM_ACCOUNT_LIMITS.member_count_max);
  const onlineOk = checkCount("online_count",
    TEAM_ACCOUNT_LIMITS.online_count_min,
    TEAM_ACCOUNT_LIMITS.online_count_max);
  const adminOk = checkCount("admin_count",
    TEAM_ACCOUNT_LIMITS.admin_count_min,
    TEAM_ACCOUNT_LIMITS.admin_count_max);
  if (memberOk && onlineOk &&
      (rec.online_count as number) > (rec.member_count as number)) {
    defects.push("online-exceeds-member");
  }
  if (memberOk && adminOk &&
      (rec.admin_count as number) > (rec.member_count as number)) {
    defects.push("admin-exceeds-member");
  }
  if (memberOk && adminOk && (rec.member_count as number) > 0 &&
      (rec.admin_count as number) < 1) {
    defects.push("team-without-admin");
  }
  if ("team_name_zh" in rec) {
    const v = rec.team_name_zh;
    if (typeof v !== "string" || v.length === 0 ||
        v.length > TEAM_ACCOUNT_LIMITS.team_name_max_chars ||
        v !== v.trim() || /[\u0000-\u001f\u007f]/.test(v)) {
      defects.push("team-name-zh-invalid");
    }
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

/** 当前默认声明: 空团队占位, 示例不冒充真数. */
export function currentTeamAccountClaim(): TeamAccountClaim {
  return {
    enabled: true,
    team_name_zh: "团队账号",
    member_count: 0,
    online_count: 0,
    admin_count: 0,
    show_avatars: true,
    facade_ready: false,
    accepted: false,
    price: null,
  };
}

/** 团队摘要: 合法且 enabled 时返回成员/在线/管理员计数串;
 *  不合法/disabled 返回空串 fail-closed, 不假装有真数. */
export function teamAccountSummary(claim: unknown): string {
  if (!validateTeamAccountClaim(claim).ok) return "";
  const c = claim as TeamAccountClaim;
  if (!c.enabled) return "";
  return `${c.team_name_zh} · 成员 ${c.member_count} · ` +
    `在线 ${c.online_count} · 管理员 ${c.admin_count}`;
}

/** 规划团队账号面: opts 精确键集严格校验, reducedMotion 关面.
 *  非法输入返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitTeamAccount(opts: {
  teamNameZh?: string; memberCount?: number; onlineCount?: number;
  adminCount?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "teamNameZh", "memberCount", "onlineCount", "adminCount",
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
  const claim: TeamAccountClaim = {
    ...currentTeamAccountClaim(),
    enabled: !(opts.reducedMotion ?? false),
    ...(opts.teamNameZh !== undefined
      ? { team_name_zh: opts.teamNameZh } : {}),
    ...(opts.memberCount !== undefined
      ? { member_count: opts.memberCount } : {}),
    ...(opts.onlineCount !== undefined
      ? { online_count: opts.onlineCount } : {}),
    ...(opts.adminCount !== undefined
      ? { admin_count: opts.adminCount } : {}),
  };
  const verdict = validateTeamAccountClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    summary: teamAccountSummary(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? teamAccountSummary(claim)
      : "团队账号面静止（减少动态）",
  };
}
