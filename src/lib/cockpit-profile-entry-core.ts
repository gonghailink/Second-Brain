// Cockpit profile entry core — 个人资料入口 + 严格校验
// (对齐 2026-12-24 最新界面团队账号/设置显示分类、管理员超集
// 不设会员门、会员在支付系统内衍生、价格数值不写死).
// Pure logic, no bindings. Facade is NOT finished:
// facade_ready pinned strictly false — 未完成不冒充.
// accepted=false, price=null, purchasable=false until
// Commander acceptance. Not deployed, no real account data.
export const PROFILE_ENTRY_IDS = [
  "profile", "security", "membership", "preferences",
] as const;
export type ProfileEntryId = (typeof PROFILE_ENTRY_IDS)[number];

export const PROFILE_ENTRY_LABELS_ZH: Record<ProfileEntryId, string> = {
  "profile": "个人资料",
  "security": "账号安全",
  "membership": "会员状态",
  "preferences": "设置偏好",
};

export const PROFILE_TIERS = ["free", "entry", "mid", "high"] as const;
export type ProfileTier = (typeof PROFILE_TIERS)[number];

export const PROFILE_AVATAR_STYLES = [
  "initials", "default", "photo",
] as const;

export const PROFILE_ENTRY_LIMITS = {
  badge_count_min: 0, badge_count_max: 999,
  total_badge_max: 3996,
  columns_min: 1, columns_max: 2,
  display_name_max: 32,
} as const;

/** 未登录占位名, 访客不冒充已登录用户. */
export const PROFILE_GUEST_NAME_ZH = "访客";

export interface ProfileEntryItem {
  id: string;
  label_zh: string;
  locked: boolean;
  badge_count: number;
}

export interface ProfileEntryClaim {
  enabled: boolean;
  signed_in: boolean;
  display_name_zh: string;
  avatar_style: string;
  has_photo: boolean;
  show_avatar: boolean;
  show_tier_badge: boolean;
  tier: string;
  admin: boolean;
  membership_gate: boolean;
  active_entry: string;
  entries: ProfileEntryItem[];
  total_badge: number;
  columns: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface ProfileEntryVerdict {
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
  "enabled", "signed_in", "display_name_zh", "avatar_style",
  "has_photo", "show_avatar", "show_tier_badge", "tier", "admin",
  "membership_gate", "active_entry", "entries", "total_badge",
  "columns", "facade_ready", "accepted", "purchasable", "price",
]);
const ENTRY_KEYS = new Set(["id", "label_zh", "locked", "badge_count"]);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}
function isIntIn(v: unknown, lo: number, hi: number): boolean {
  return isFiniteNumber(v) && Number.isInteger(v) && v >= lo && v <= hi;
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

/** 严格校验个人资料入口声明. 精确键集 (多余/缺失/同形字含
 *  西里尔 т·ԁ/零宽/全角伪装键一律拒, 条目级同严);
 *  enabled/signed_in/has_photo/show_avatar/show_tier_badge/
 *  admin/membership_gate 严格 boolean; display_name_zh 非空
 *  无首尾空白无控制字符 ≤32, 未登录恒「访客」且 tier 恒
 *  free、头像恒 default 无照片 (访客不冒充已登录/付费);
 *  avatar_style 三值白名单, photo 须 has_photo, 藏头像时
 *  恒 default; tier 四档白名单大小写敏感; admin 时
 *  membership_gate 恒严格 false (管理员超集不设会员门);
 *  entries 恰四项顺序/中文标签钉死, locked 严格 boolean,
 *  badge_count 整数 0..999, total_badge 整数且恒等于条目
 *  徽章之和 (总数对不上拒); active_entry 四入口白名单且
 *  不得为锁定入口; columns 整数 1..2; 字符串数/NaN/
 *  Infinity/boolean/小数冒充数拒; facade_ready/accepted/
 *  purchasable 恒严格 false; price 恒 null. Fail-closed. */
export function validateProfileEntryClaim(
  input: unknown,
): ProfileEntryVerdict {
  const defects: string[] = [];
  const done = (): ProfileEntryVerdict => ({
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
  for (const k of [
    "enabled", "signed_in", "has_photo", "show_avatar",
    "show_tier_badge", "admin", "membership_gate",
  ]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k.replaceAll("_", "-")}-not-boolean`);
    }
  }
  if ("display_name_zh" in rec) {
    const v = rec.display_name_zh;
    if (typeof v !== "string" || v.length === 0 ||
        v.length > PROFILE_ENTRY_LIMITS.display_name_max ||
        v !== v.trim() || /[\u0000-\u001f\u007f]/.test(v)) {
      defects.push("display-name-invalid");
    } else if (rec.signed_in === false && v !== PROFILE_GUEST_NAME_ZH) {
      defects.push("guest-name-claimed");
    }
  }
  if ("avatar_style" in rec &&
      !(PROFILE_AVATAR_STYLES as readonly string[])
        .includes(rec.avatar_style as string)) {
    defects.push("avatar-style-unknown");
  }
  if (rec.avatar_style === "photo" && rec.has_photo !== true) {
    defects.push("photo-avatar-without-photo");
  }
  if (rec.show_avatar === false && rec.avatar_style !== "default") {
    defects.push("hidden-avatar-style-claimed");
  }
  if (rec.signed_in === false) {
    if (rec.tier !== "free") defects.push("guest-tier-claimed");
    if (rec.avatar_style !== "default" || rec.has_photo === true) {
      defects.push("guest-avatar-claimed");
    }
    if (rec.admin === true) defects.push("guest-admin-claimed");
  }
  if ("tier" in rec &&
      !(PROFILE_TIERS as readonly string[]).includes(rec.tier as string)) {
    defects.push("tier-unknown");
  }
  if (rec.admin === true && rec.membership_gate !== false) {
    defects.push("admin-membership-gate-claimed");
  }
  if ("columns" in rec && !isIntIn(
    rec.columns,
    PROFILE_ENTRY_LIMITS.columns_min,
    PROFILE_ENTRY_LIMITS.columns_max,
  )) {
    defects.push("columns-out-of-range");
  }
  let badgeSum: number | null = null;
  const lockedById = new Map<string, boolean>();
  if ("entries" in rec) {
    const entries = rec.entries;
    if (!Array.isArray(entries) ||
        entries.length !== PROFILE_ENTRY_IDS.length) {
      defects.push("entries-not-four");
    } else {
      badgeSum = 0;
      entries.forEach((entry, i) => {
        const wantId = PROFILE_ENTRY_IDS[i];
        if (typeof entry !== "object" || entry === null ||
            Array.isArray(entry)) {
          defects.push(`entry-not-object:${i}`);
          badgeSum = null;
          return;
        }
        const e = entry as Record<string, unknown>;
        checkKeys(e, ENTRY_KEYS, defects, `entry${i}-`);
        if ("id" in e && e.id !== wantId) {
          defects.push(`entry-id-mismatch:${i}`);
        }
        if ("label_zh" in e &&
            e.label_zh !== PROFILE_ENTRY_LABELS_ZH[wantId]) {
          defects.push(`entry-label-mismatch:${i}`);
        }
        if ("locked" in e && typeof e.locked !== "boolean") {
          defects.push(`locked-not-boolean:${i}`);
        } else if (typeof e.locked === "boolean") {
          lockedById.set(wantId, e.locked);
        }
        if ("badge_count" in e) {
          if (!isIntIn(
            e.badge_count,
            PROFILE_ENTRY_LIMITS.badge_count_min,
            PROFILE_ENTRY_LIMITS.badge_count_max,
          )) {
            defects.push(`badge-count-out-of-range:${i}`);
            badgeSum = null;
          } else if (badgeSum !== null) {
            badgeSum += e.badge_count as number;
          }
        }
      });
    }
  }
  if ("total_badge" in rec) {
    if (!isIntIn(rec.total_badge, 0, PROFILE_ENTRY_LIMITS.total_badge_max)) {
      defects.push("total-badge-out-of-range");
    } else if (badgeSum !== null && rec.total_badge !== badgeSum) {
      defects.push("total-badge-mismatch");
    }
  }
  if ("active_entry" in rec) {
    const a = rec.active_entry;
    if (!(PROFILE_ENTRY_IDS as readonly string[]).includes(a as string)) {
      defects.push("active-entry-unknown");
    } else if (lockedById.get(a as string) === true) {
      defects.push("active-entry-locked");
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

/** 当前默认声明: 未登录访客占位, free 档, 默认头像, 个人
 *  资料/设置偏好开放、账号安全/会员状态灰锁 (未登录不冒充
 *  可进), 徽章恒 0 示例不冒充真数, 一列. */
export function currentProfileEntryClaim(): ProfileEntryClaim {
  return {
    enabled: true,
    signed_in: false,
    display_name_zh: PROFILE_GUEST_NAME_ZH,
    avatar_style: "default",
    has_photo: false,
    show_avatar: true,
    show_tier_badge: true,
    tier: "free",
    admin: false,
    membership_gate: false,
    active_entry: "profile",
    entries: PROFILE_ENTRY_IDS.map((id) => ({
      id,
      label_zh: PROFILE_ENTRY_LABELS_ZH[id],
      locked: id === "security" || id === "membership",
      badge_count: 0,
    })),
    total_badge: 0,
    columns: 1,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

/** 入口布局: 合法且 enabled 时按列切分入口 id 行 (灰锁入口
 *  保留可见不藏); 不合法/disabled 返回空数组. */
export function profileEntryLayout(claim: unknown): string[][] {
  if (!validateProfileEntryClaim(claim).ok) return [];
  const c = claim as ProfileEntryClaim;
  if (!c.enabled) return [];
  const rows: string[][] = [];
  for (let i = 0; i < c.entries.length; i += c.columns) {
    rows.push(c.entries.slice(i, i + c.columns).map((e) => e.id));
  }
  return rows;
}

/** 入口摘要: 合法启用才出名字/档位串, 未登录明标访客,
 *  非法/disabled 空串. */
export function profileEntrySummary(claim: unknown): string {
  if (!validateProfileEntryClaim(claim).ok) return "";
  const c = claim as ProfileEntryClaim;
  if (!c.enabled) return "";
  const who = c.signed_in ? c.display_name_zh : `${PROFILE_GUEST_NAME_ZH}·未登录`;
  const tier = c.show_tier_badge ? ` · ${c.tier}` : "";
  const admin = c.admin ? " · 管理员" : "";
  return `个人资料入口 · ${who}${tier}${admin}`;
}

/** 规划个人资料入口: opts 精确键集严格校验, signedIn 时
 *  解锁账号安全/会员状态并用首字母头像, reducedMotion
 *  关面. 非法返回 ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitProfileEntry(opts: {
  signedIn?: boolean; displayNameZh?: string; tier?: string;
  admin?: boolean; columns?: number; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "signedIn", "displayNameZh", "tier", "admin", "columns",
    "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  for (const k of ["signedIn", "admin", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const base = currentProfileEntryClaim();
  const signedIn = opts.signedIn ?? false;
  const claim: ProfileEntryClaim = {
    ...base,
    enabled: !(opts.reducedMotion ?? false),
    signed_in: signedIn,
    display_name_zh: signedIn
      ? (opts.displayNameZh ?? "用户")
      : PROFILE_GUEST_NAME_ZH,
    avatar_style: signedIn ? "initials" : "default",
    ...(opts.tier !== undefined ? { tier: opts.tier } : {}),
    ...(opts.admin !== undefined ? { admin: opts.admin } : {}),
    ...(opts.columns !== undefined ? { columns: opts.columns } : {}),
    entries: base.entries.map((e) => ({
      ...e,
      locked: signedIn ? false : e.locked,
    })),
  };
  const verdict = validateProfileEntryClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    layout: profileEntryLayout(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
    summary_zh: claim.enabled
      ? profileEntrySummary(claim)
      : "个人资料入口静止（减少动态）",
  };
}
