// Cockpit notification core — 通知中心层 + 严格校验
// (2026-12-24 最新界面配套: 通知铃/未读徽章/通知面板,
// 示例数不冒充真数). Pure logic, no bindings: notification
// claim the cockpit client applies. Facade is NOT finished:
// facade_ready pinned strictly false, any claim otherwise
// rejected — 未完成不冒充. accepted=false, price=null,
// purchasable=false until Commander acceptance / James
// pricing. Not deployed.
export const NOTIFICATION_POSITIONS = [
  "top-right", "top-left", "bottom-right", "bottom-left",
] as const;
export type NotificationPosition =
  (typeof NOTIFICATION_POSITIONS)[number];

export const NOTIFICATION_SORT_MODES = [
  "recent", "oldest", "priority",
] as const;
export type NotificationSortMode =
  (typeof NOTIFICATION_SORT_MODES)[number];

export const NOTIFICATION_CATEGORIES = [
  "system", "team", "task", "data", "shop",
] as const;
export type NotificationCategory =
  (typeof NOTIFICATION_CATEGORIES)[number];

export interface NotificationClaim {
  enabled: boolean;
  unread_count: number;
  total_count: number;
  visible_count: number;
  max_items: number;
  show_badge: boolean;
  sound_enabled: boolean;
  user_gesture: boolean;
  do_not_disturb: boolean;
  position: string;
  sort_mode: string;
  active_category: string;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface NotificationVerdict {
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
  "enabled", "unread_count", "total_count", "visible_count",
  "max_items", "show_badge", "sound_enabled", "user_gesture",
  "do_not_disturb", "position", "sort_mode", "active_category",
  "facade_ready", "accepted", "purchasable", "price",
]);

function intIn(v: unknown, lo: number, hi: number): v is number {
  return typeof v === "number" && Number.isInteger(v) &&
    v >= lo && v <= hi;
}

/** 严格校验一份通知声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ U+0501/零宽/全角伪装键一律拒, 折叠查重);
 *  enabled/show_badge/sound_enabled/user_gesture/
 *  do_not_disturb 严格 boolean; unread_count/total_count 整数
 *  0..9999 (默认 0, 示例不冒充真数), visible_count 整数
 *  0..100, max_items 整数 1..100; unread 恒不超 total (未读
 *  多于总数冒充拒), visible 恒不超 total 与 max_items,
 *  enabled 且有通知时 visible 恒 >0 (开了全藏冒充已显示拒);
 *  position 四值/sort_mode 三值/active_category 五值白名单
 *  大小写敏感; 免打扰时声音恒关 (免打扰还响冒充拒); 声音开
 *  必须有用户手势 (无手势自动响冒充拒); 字符串数/NaN/
 *  Infinity/boolean/小数冒充数拒; facade_ready/accepted/
 *  purchasable 恒严格 false; price 恒 null. Fail-closed. */
export function validateNotificationClaim(
  input: unknown,
): NotificationVerdict {
  const defects: string[] = [];
  const done = (): NotificationVerdict => ({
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
  for (const k of [
    "enabled", "show_badge", "sound_enabled", "user_gesture",
    "do_not_disturb",
  ]) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k}-not-boolean`);
    }
  }
  if ("unread_count" in rec && !intIn(rec.unread_count, 0, 9999)) {
    defects.push("unread_count-out-of-range");
  }
  if ("total_count" in rec && !intIn(rec.total_count, 0, 9999)) {
    defects.push("total_count-out-of-range");
  }
  if ("visible_count" in rec && !intIn(rec.visible_count, 0, 100)) {
    defects.push("visible_count-out-of-range");
  }
  if ("max_items" in rec && !intIn(rec.max_items, 1, 100)) {
    defects.push("max_items-out-of-range");
  }
  if (intIn(rec.unread_count, 0, 9999) &&
      intIn(rec.total_count, 0, 9999) &&
      rec.unread_count > rec.total_count) {
    defects.push("unread-exceeds-total");
  }
  if (intIn(rec.visible_count, 0, 100) &&
      intIn(rec.total_count, 0, 9999) &&
      rec.visible_count > rec.total_count) {
    defects.push("visible-exceeds-total");
  }
  if (intIn(rec.visible_count, 0, 100) &&
      intIn(rec.max_items, 1, 100) &&
      rec.visible_count > rec.max_items) {
    defects.push("visible-exceeds-max-items");
  }
  if (rec.enabled === true && intIn(rec.total_count, 0, 9999) &&
      rec.total_count > 0 && rec.visible_count === 0) {
    defects.push("enabled-but-none-visible");
  }
  if ("position" in rec &&
      !(typeof rec.position === "string" &&
        (NOTIFICATION_POSITIONS as readonly string[])
          .includes(rec.position))) {
    defects.push("position-not-allowed");
  }
  if ("sort_mode" in rec &&
      !(typeof rec.sort_mode === "string" &&
        (NOTIFICATION_SORT_MODES as readonly string[])
          .includes(rec.sort_mode))) {
    defects.push("sort_mode-not-allowed");
  }
  if ("active_category" in rec &&
      !(typeof rec.active_category === "string" &&
        (NOTIFICATION_CATEGORIES as readonly string[])
          .includes(rec.active_category))) {
    defects.push("active_category-not-allowed");
  }
  if (rec.do_not_disturb === true && rec.sound_enabled === true) {
    defects.push("do-not-disturb-with-sound");
  }
  if (rec.sound_enabled === true && rec.user_gesture !== true) {
    defects.push("sound-without-gesture");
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

/** 当前实盘默认声明: 通知开、右上角、最近优先、系统分类、
 *  无通知占位 (计数全 0, 示例不冒充真数), 声音关、免打扰关. */
export function currentNotificationClaim(): NotificationClaim {
  return {
    enabled: true,
    unread_count: 0,
    total_count: 0,
    visible_count: 0,
    max_items: 20,
    show_badge: true,
    sound_enabled: false,
    user_gesture: false,
    do_not_disturb: false,
    position: "top-right",
    sort_mode: "recent",
    active_category: "system",
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

/** 未读徽章文字: 声明先过严格校验, 不合法/disabled/藏徽章/
 *  零未读返回空串 (fail-closed, 不假装有提醒); 超 99 显 99+. */
export function notificationBadgeText(claim: unknown): string {
  if (!validateNotificationClaim(claim).ok) return "";
  const c = claim as NotificationClaim;
  if (!c.enabled || !c.show_badge || c.unread_count === 0) return "";
  return c.unread_count > 99 ? "99+" : `${c.unread_count}`;
}

/** 通知摘要: 合法启用才出计数串, 空通知明标暂无;
 *  非法/disabled 返回空串. */
export function notificationSummary(claim: unknown): string {
  if (!validateNotificationClaim(claim).ok) return "";
  const c = claim as NotificationClaim;
  if (!c.enabled) return "";
  if (c.total_count === 0) return "暂无通知";
  const dnd = c.do_not_disturb ? "·免打扰" : "";
  return `通知${c.total_count}·未读${c.unread_count}${dnd}`;
}

/** 规划通知: opts 精确键集严格校验 (camelCase 合法、同形字
 *  键仍挡), unreadCount/totalCount 决定计数, visible 自动
 *  取 min(total, max_items), doNotDisturb 时自动关声音,
 *  reducedMotion 关声音. 非法输入 ok=false + reason,
 *  不抛错, price 恒 null, purchasable 恒 false. */
export function planCockpitNotification(opts: {
  unreadCount?: number; totalCount?: number;
  doNotDisturb?: boolean; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "unreadCount", "totalCount", "doNotDisturb", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  const base = currentNotificationClaim();
  const total = opts.totalCount ?? 0;
  const claim: NotificationClaim = {
    ...base,
    unread_count: opts.unreadCount ?? 0,
    total_count: total,
    visible_count: typeof total === "number" && Number.isInteger(total)
      ? Math.max(0, Math.min(total, base.max_items))
      : 0,
    do_not_disturb: opts.doNotDisturb ?? false,
    sound_enabled: false,
  };
  const verdict = validateNotificationClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    badge_text: notificationBadgeText(claim),
    summary: notificationSummary(claim),
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
  };
}
