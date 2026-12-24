import { describe, expect, it } from "vitest";
import {
  TASK_FILTERS,
  TASK_SORT_MODES,
  currentTaskCenterClaim,
  planCockpitTaskCenter,
  taskCenterSummary,
  validateTaskCenterClaim,
} from "../../src/lib/cockpit-task-center-core";

const base = () => ({ ...currentTaskCenterClaim() });
const withTasks = () => ({
  ...base(),
  total_count: 10, pending_count: 4, running_count: 2,
  done_count: 3, failed_count: 1, overdue_count: 2,
  badge_count: 6, visible_count: 10,
});

describe("cockpit-task-center-core", () => {
  it("当前声明合法, 空任务摘要明标暂无", () => {
    expect(validateTaskCenterClaim(base()).ok).toBe(true);
    expect(taskCenterSummary(base())).toBe("任务中心 · 暂无任务");
    expect(taskCenterSummary(withTasks())).toContain("待办4 进行2");
  });

  it("五筛选三排序逐一合法, 大小写敏感", () => {
    for (const f of TASK_FILTERS) {
      expect(validateTaskCenterClaim({ ...base(), active_filter: f }).ok)
        .toBe(true);
    }
    for (const s of TASK_SORT_MODES) {
      expect(validateTaskCenterClaim({ ...base(), sort_mode: s }).ok)
        .toBe(true);
    }
    expect(validateTaskCenterClaim({ ...base(), active_filter: "ALL" }).ok)
      .toBe(false);
    expect(validateTaskCenterClaim({ ...base(), sort_mode: "Due" }).ok)
      .toBe(false);
  });

  it("边界: max_items 1/100, 计数上限, badge 封顶 999", () => {
    expect(validateTaskCenterClaim({ ...base(), max_items: 1 }).ok).toBe(true);
    expect(validateTaskCenterClaim({ ...base(), max_items: 100 }).ok)
      .toBe(true);
    expect(validateTaskCenterClaim({ ...base(), max_items: 0 }).ok).toBe(false);
    expect(validateTaskCenterClaim({ ...base(), max_items: 101 }).ok)
      .toBe(false);
    const big = {
      ...base(), total_count: 2000, pending_count: 1500, running_count: 500,
      badge_count: 999, visible_count: 20,
    };
    expect(validateTaskCenterClaim(big).ok).toBe(true);
    expect(validateTaskCenterClaim({ ...big, badge_count: 1000 }).ok)
      .toBe(false);
  });

  it("越界/非整数/非有限/冒充数拒", () => {
    for (const bad of [-1, 10000, 1.5, NaN, Infinity, "4", true, null]) {
      expect(validateTaskCenterClaim({ ...base(), pending_count: bad }).ok)
        .toBe(false);
    }
    expect(validateTaskCenterClaim({ ...base(), visible_count: 101 }).ok)
      .toBe(false);
  });

  it("计数对版: 总数对不上/逾期超开/徽章错配拒", () => {
    expect(validateTaskCenterClaim({ ...withTasks(), total_count: 11 }).ok)
      .toBe(false);
    expect(validateTaskCenterClaim({ ...withTasks(), overdue_count: 7 }).ok)
      .toBe(false);
    expect(validateTaskCenterClaim({ ...withTasks(), badge_count: 5 }).ok)
      .toBe(false);
    expect(validateTaskCenterClaim({ ...withTasks(), badge_count: 10 }).ok)
      .toBe(false);
  });

  it("visible 对版: 超总数/超 max/启用全藏拒", () => {
    expect(validateTaskCenterClaim({ ...withTasks(), visible_count: 11 }).ok)
      .toBe(false);
    expect(validateTaskCenterClaim(
      { ...withTasks(), max_items: 5, visible_count: 6 }).ok).toBe(false);
    expect(validateTaskCenterClaim({ ...withTasks(), visible_count: 0 }).ok)
      .toBe(false);
  });

  it("严 boolean 与藏完成筛完成拒", () => {
    expect(validateTaskCenterClaim({ ...base(), enabled: 1 }).ok).toBe(false);
    expect(validateTaskCenterClaim({ ...base(), show_completed: "true" }).ok)
      .toBe(false);
    expect(validateTaskCenterClaim(
      { ...base(), show_completed: false, active_filter: "done" }).ok)
      .toBe(false);
    expect(validateTaskCenterClaim(
      { ...base(), show_completed: false, active_filter: "pending" }).ok)
      .toBe(true);
  });

  it("facade/accepted/purchasable/price 冒充拒", () => {
    expect(validateTaskCenterClaim({ ...base(), facade_ready: true }).ok)
      .toBe(false);
    expect(validateTaskCenterClaim({ ...base(), accepted: true }).ok)
      .toBe(false);
    expect(validateTaskCenterClaim({ ...base(), purchasable: true }).ok)
      .toBe(false);
    expect(validateTaskCenterClaim({ ...base(), price: 0 }).ok).toBe(false);
  });

  it("缺失/多余/同形字/零宽/全角键拒", () => {
    const missing = base() as Record<string, unknown>;
    delete missing.sort_mode;
    expect(validateTaskCenterClaim(missing).ok).toBe(false);
    expect(validateTaskCenterClaim({ ...base(), extra: 1 }).ok).toBe(false);
    // 西里尔 т (U+0442) 伪装 total_count 的 t
    expect(validateTaskCenterClaim(
      { ...base(), "тotal_count": 0 }).ok).toBe(false);
    // 西里尔 ԁ (U+0501) 伪装 done_count 的 d
    expect(validateTaskCenterClaim(
      { ...base(), "ԁone_count": 0 }).ok).toBe(false);
    expect(validateTaskCenterClaim(
      { ...base(), "total​_count": 0 }).ok).toBe(false);
    expect(validateTaskCenterClaim(
      { ...base(), "ｔotal_count": 0 }).ok).toBe(false);
  });

  it("非对象 fail-closed 不抛错, disabled 空摘要", () => {
    for (const bad of [null, undefined, 42, "x", []]) {
      expect(validateTaskCenterClaim(bad).ok).toBe(false);
      expect(taskCenterSummary(bad)).toBe("");
    }
    expect(taskCenterSummary({ ...withTasks(), enabled: false })).toBe("");
  });

  it("plan 严格: 合法规划/同形字键/坏枚举/reducedMotion", () => {
    const ok = planCockpitTaskCenter(
      { activeFilter: "pending", sortMode: "priority", maxItems: 50 });
    expect(ok.ok).toBe(true);
    if (ok.ok) {
      expect(ok.claim.active_filter).toBe("pending");
      expect(ok.price).toBeNull();
      expect(ok.motion).toBe("full");
    }
    const reduced = planCockpitTaskCenter({ reducedMotion: true });
    expect(reduced.ok && reduced.motion).toBe("reduced");
    expect(planCockpitTaskCenter({ activeFilter: "nope" }).ok).toBe(false);
    expect(planCockpitTaskCenter({ maxItems: 0 }).ok).toBe(false);
    expect(planCockpitTaskCenter(
      { showCompleted: false, activeFilter: "done" }).ok).toBe(false);
    expect(planCockpitTaskCenter(
      { "acтiveFilter": "all" } as never).ok).toBe(false);
    expect(planCockpitTaskCenter(
      { reducedMotion: 1 } as never).ok).toBe(false);
  });
});
