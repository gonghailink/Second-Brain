// Cockpit task center core — 用户 AI 五中心之任务中心 + 严格校验
// (James 2026-12-23: 技能/数据/创作/任务/会员五中心开关式, 会员
// 决定能用什么, 基础免费高级默认关; 任务中心管待办/进行/完成/
// 失败计数与筛选). Pure logic, no bindings. Facade is NOT finished:
// facade_ready pinned strictly false — 未完成不冒充. accepted=false,
// price=null, purchasable=false until Commander acceptance / James
// pricing. 示例计数不冒充真数, 默认全 0. Not deployed.
export const TASK_FILTERS = [
  "all", "pending", "running", "done", "failed",
] as const;
export type TaskFilter = (typeof TASK_FILTERS)[number];

export const TASK_FILTER_LABELS_ZH: Record<TaskFilter, string> = {
  "all": "全部",
  "pending": "待办",
  "running": "进行中",
  "done": "已完成",
  "failed": "失败",
};

export const TASK_SORT_MODES = ["due", "created", "priority"] as const;
export type TaskSortMode = (typeof TASK_SORT_MODES)[number];

export const TASK_CENTER_LIMITS = {
  count_min: 0, count_max: 9999,
  badge_count_min: 0, badge_count_max: 999,
  max_items_min: 1, max_items_max: 100,
  visible_count_min: 0, visible_count_max: 100,
} as const;

export interface TaskCenterClaim {
  enabled: boolean;
  show_completed: boolean;
  active_filter: string;
  sort_mode: string;
  total_count: number;
  pending_count: number;
  running_count: number;
  done_count: number;
  failed_count: number;
  overdue_count: number;
  badge_count: number;
  max_items: number;
  visible_count: number;
  facade_ready: boolean;
  accepted: boolean;
  purchasable: boolean;
  price: number | null;
}

export interface TaskCenterVerdict {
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
  "enabled", "show_completed", "active_filter", "sort_mode",
  "total_count", "pending_count", "running_count", "done_count",
  "failed_count", "overdue_count", "badge_count",
  "max_items", "visible_count",
  "facade_ready", "accepted", "purchasable", "price",
]);

const COUNT_KEYS = [
  "total_count", "pending_count", "running_count", "done_count",
  "failed_count", "overdue_count",
] as const;

function isFiniteNumber(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}
function isIntIn(v: unknown, min: number, max: number): v is number {
  return isFiniteNumber(v) && Number.isInteger(v) && v >= min && v <= max;
}

function checkKeys(
  rec: Record<string, unknown>,
  allowed: Set<string>,
  defects: string[],
): void {
  const seen = new Set<string>();
  for (const k of Object.keys(rec)) {
    const folded = foldKey(k);
    if (k !== folded || !allowed.has(k)) defects.push(`bad-key:${k}`);
    if (seen.has(folded)) defects.push(`dup-key:${folded}`);
    seen.add(folded);
  }
  for (const k of allowed) {
    if (!(k in rec)) defects.push(`missing:${k}`);
  }
}

/** 严格校验任务中心声明. 精确键集 (多余/缺失/同形字含西里尔
 *  т·ԁ U+0501/零宽/全角伪装键一律拒, 折叠查重); enabled/
 *  show_completed 严格 boolean; active_filter 五筛选、sort_mode
 *  三排序白名单大小写敏感; 六计数整数 0..9999 且待办+进行+
 *  完成+失败恒等于总数 (对不上拒), 逾期不超待办+进行;
 *  badge_count 整数 0..999 且恒等于 min(待办+进行, 999)
 *  (徽章不冒充); max_items 整数 1..100, visible_count 整数
 *  0..100 且不超总数与 max_items, enabled 且有任务时 visible
 *  恒 >0 (开了全藏冒充已显示拒), show_completed=false 时
 *  筛选恒不许 done (藏完成还筛完成拒); 字符串数/NaN/Infinity/
 *  boolean/小数冒充数拒; facade_ready/accepted/purchasable
 *  恒严格 false; price 恒 null. Fail-closed, 不抛错. */
export function validateTaskCenterClaim(
  input: unknown,
): TaskCenterVerdict {
  const defects: string[] = [];
  const done = (): TaskCenterVerdict => ({
    ok: defects.length === 0,
    facade_ready: false,
    defects,
  });
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    defects.push("not-object");
    return done();
  }
  const rec = input as Record<string, unknown>;
  checkKeys(rec, ALLOWED_KEYS, defects);
  for (const k of ["enabled", "show_completed"] as const) {
    if (k in rec && typeof rec[k] !== "boolean") {
      defects.push(`${k}-not-boolean`);
    }
  }
  if ("active_filter" in rec &&
      !(TASK_FILTERS as readonly string[]).includes(
        rec.active_filter as string)) {
    defects.push("active-filter-not-allowed");
  }
  if ("sort_mode" in rec &&
      !(TASK_SORT_MODES as readonly string[]).includes(
        rec.sort_mode as string)) {
    defects.push("sort-mode-not-allowed");
  }
  const countsOk = COUNT_KEYS.every((k) =>
    !(k in rec) || isIntIn(
      rec[k], TASK_CENTER_LIMITS.count_min, TASK_CENTER_LIMITS.count_max));
  for (const k of COUNT_KEYS) {
    if (k in rec && !isIntIn(
      rec[k], TASK_CENTER_LIMITS.count_min, TASK_CENTER_LIMITS.count_max)) {
      defects.push(`${k}-out-of-range`);
    }
  }
  if ("badge_count" in rec && !isIntIn(
    rec.badge_count,
    TASK_CENTER_LIMITS.badge_count_min,
    TASK_CENTER_LIMITS.badge_count_max)) {
    defects.push("badge-count-out-of-range");
  }
  if ("max_items" in rec && !isIntIn(
    rec.max_items,
    TASK_CENTER_LIMITS.max_items_min,
    TASK_CENTER_LIMITS.max_items_max)) {
    defects.push("max-items-out-of-range");
  }
  if ("visible_count" in rec && !isIntIn(
    rec.visible_count,
    TASK_CENTER_LIMITS.visible_count_min,
    TASK_CENTER_LIMITS.visible_count_max)) {
    defects.push("visible-count-out-of-range");
  }
  if (countsOk && COUNT_KEYS.every((k) => k in rec)) {
    const total = rec.total_count as number;
    const pending = rec.pending_count as number;
    const running = rec.running_count as number;
    const doneCount = rec.done_count as number;
    const failed = rec.failed_count as number;
    const overdue = rec.overdue_count as number;
    if (pending + running + doneCount + failed !== total) {
      defects.push("counts-do-not-sum-to-total");
    }
    if (overdue > pending + running) {
      defects.push("overdue-exceeds-open");
    }
    if (isIntIn(rec.badge_count,
      TASK_CENTER_LIMITS.badge_count_min,
      TASK_CENTER_LIMITS.badge_count_max) &&
        rec.badge_count !== Math.min(pending + running, 999)) {
      defects.push("badge-count-mismatch");
    }
    if (isIntIn(rec.visible_count,
      TASK_CENTER_LIMITS.visible_count_min,
      TASK_CENTER_LIMITS.visible_count_max)) {
      const visible = rec.visible_count as number;
      if (visible > total) defects.push("visible-exceeds-total");
      if (isIntIn(rec.max_items,
        TASK_CENTER_LIMITS.max_items_min,
        TASK_CENTER_LIMITS.max_items_max) &&
          visible > (rec.max_items as number)) {
        defects.push("visible-exceeds-max-items");
      }
      if (rec.enabled === true && total > 0 && visible === 0) {
        defects.push("enabled-but-nothing-visible");
      }
    }
  }
  if (rec.show_completed === false && rec.active_filter === "done") {
    defects.push("done-filter-while-completed-hidden");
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

/** 当前默认声明: 空任务占位, 计数全 0, 示例不冒充真数. */
export function currentTaskCenterClaim(): TaskCenterClaim {
  return {
    enabled: true,
    show_completed: true,
    active_filter: "all",
    sort_mode: "due",
    total_count: 0,
    pending_count: 0,
    running_count: 0,
    done_count: 0,
    failed_count: 0,
    overdue_count: 0,
    badge_count: 0,
    max_items: 20,
    visible_count: 0,
    facade_ready: false,
    accepted: false,
    purchasable: false,
    price: null,
  };
}

/** 任务中心摘要: 合法且 enabled 才出计数串, 空任务明标暂无;
 *  不合法/disabled 返回空串 fail-closed. */
export function taskCenterSummary(claim: unknown): string {
  if (!validateTaskCenterClaim(claim).ok) return "";
  const c = claim as TaskCenterClaim;
  if (!c.enabled) return "";
  if (c.total_count === 0) return "任务中心 · 暂无任务";
  const label = TASK_FILTER_LABELS_ZH[c.active_filter as TaskFilter];
  return `任务中心 · ${label} · 待办${c.pending_count} 进行${c.running_count}` +
    ` 完成${c.done_count} 失败${c.failed_count} 逾期${c.overdue_count}`;
}

/** 规划任务中心: opts 精确键集严格校验 (camelCase 合法、同形字
 *  键仍挡), reducedMotion 只关动效不关中心. 非法返回
 *  ok=false + reason, 不抛错, price 恒 null. */
export function planCockpitTaskCenter(opts: {
  activeFilter?: string; sortMode?: string; maxItems?: number;
  showCompleted?: boolean; reducedMotion?: boolean;
} = {}) {
  const fail = (reason: string) =>
    ({ ok: false as const, reason, facade_ready: false as const, price: null });
  if (typeof opts !== "object" || opts === null || Array.isArray(opts)) {
    return fail("opts-not-object");
  }
  const allowed = new Set([
    "activeFilter", "sortMode", "maxItems", "showCompleted", "reducedMotion",
  ]);
  for (const k of Object.keys(opts)) {
    if (k.toLowerCase() !== foldKey(k) || !allowed.has(k)) {
      return fail(`bad-key:${k}`);
    }
  }
  for (const k of ["showCompleted", "reducedMotion"] as const) {
    if (opts[k] !== undefined && typeof opts[k] !== "boolean") {
      return fail(`${k}-must-be-boolean`);
    }
  }
  const claim: TaskCenterClaim = {
    ...currentTaskCenterClaim(),
    ...(opts.activeFilter !== undefined
      ? { active_filter: opts.activeFilter } : {}),
    ...(opts.sortMode !== undefined ? { sort_mode: opts.sortMode } : {}),
    ...(opts.maxItems !== undefined ? { max_items: opts.maxItems } : {}),
    ...(opts.showCompleted !== undefined
      ? { show_completed: opts.showCompleted } : {}),
  };
  const verdict = validateTaskCenterClaim(claim);
  if (!verdict.ok) return fail(verdict.defects[0]);
  return {
    ok: true as const,
    claim,
    summary_zh: taskCenterSummary(claim),
    motion: (opts.reducedMotion ?? false) ? "reduced" : "full",
    facade_ready: false as const,
    accepted: false as const,
    price: null,
    purchasable: false,
  };
}
