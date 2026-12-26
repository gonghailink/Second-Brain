'use strict';
/**
 * tier_charts.js — 会员等级决定数据图表显示数（驾驶舱右栏/手机顶展开共用逻辑）
 *
 * 掌舵人定版（2026-12-24）：
 *  - 数据指数图表按用户会员等级决定显示多少个，普通用户只显示基础的。
 *  - 商店 = 买会员的地方；市场 = 虚拟世界购物/开店/广告。锁格点击去商店，不去市场。
 *  - 公共面不出现内部方法名；成长趋势为公共标签。
 *  - price = null（价格待定，定价/支付施工时点保留域，本件不接支付、不写死金额）。
 *
 * 显示数：普通 free 2 / 入门 entry 4 / 中级 medium 6 / 高级 advanced 6 + 深数据。
 * 管理员 = 公共用户超集：全图 + 深数据（同界面同流程，不走后门简化版）。
 * 纯逻辑零依赖：不读 DOM、不联网、不存偏好；宿主拿到结果后渲染。
 */

const PRICE = null; // 价格待定，禁止在此写死金额

const TIERS = Object.freeze([
  Object.freeze({ id: 'free',     label: '普通', icon: '🌱', storage: '4M',   chartCount: 2, deepData: false }),
  Object.freeze({ id: 'entry',    label: '入门', icon: '⭐', storage: '300M', chartCount: 4, deepData: false }),
  Object.freeze({ id: 'medium',   label: '中级', icon: '💎', storage: '1G',   chartCount: 6, deepData: false }),
  Object.freeze({ id: 'advanced', label: '高级', icon: '👑', storage: '10G',  chartCount: 6, deepData: true  }),
]);

// 六格默认指标（顺序即解锁顺序：前两格为普通用户基础图）
const INDICATORS = Object.freeze([
  Object.freeze({ id: 'knowledge_nodes', label: '知识节点', icon: '🧠', basic: true  }),
  Object.freeze({ id: 'knowledge_links', label: '知识链接', icon: '🔗', basic: true  }),
  Object.freeze({ id: 'growth_trend',    label: '成长趋势', icon: '📈', basic: false }),
  Object.freeze({ id: 'group_activity',  label: '群聊活跃', icon: '👥', basic: false }),
  Object.freeze({ id: 'task_done',       label: '任务完成', icon: '✅', basic: false }),
  Object.freeze({ id: 'market',          label: '市场',     icon: '🏪', basic: false }),
]);

const CHART_TYPES = Object.freeze(['折线', '柱状', '环图', '雷达', '热力', '散点']);

function tierById(id) {
  const t = TIERS.find((x) => x.id === id);
  if (!t) throw new RangeError(`unknown tier: ${id}`);
  return t;
}

/**
 * 给定等级（及是否管理员），返回六格的显示状态。
 * 每格：{ indicator, unlocked, deepData, lockAction }
 * 锁格 lockAction 恒为 'shop'（去商店买会员），永不指向市场。
 */
function chartSlots(tierId, { isAdmin = false } = {}) {
  const tier = tierById(tierId);
  const count = isAdmin ? INDICATORS.length : tier.chartCount;
  const deep = isAdmin ? true : tier.deepData;
  return INDICATORS.map((indicator, i) => {
    const unlocked = i < count;
    return Object.freeze({
      indicator,
      unlocked,
      deepData: unlocked && deep,
      lockAction: unlocked ? null : 'shop',
    });
  });
}

function visibleChartCount(tierId, opts) {
  return chartSlots(tierId, opts).filter((s) => s.unlocked).length;
}

/** 升级提示：当前等级锁了几格、下一档解锁到几格；已最高档/管理员返回 null。 */
function upgradeHint(tierId, { isAdmin = false } = {}) {
  if (isAdmin) return null;
  const idx = TIERS.findIndex((t) => t.id === tierId);
  if (idx < 0) throw new RangeError(`unknown tier: ${tierId}`);
  const next = TIERS[idx + 1];
  if (!next) return null;
  return Object.freeze({
    from: TIERS[idx].id,
    to: next.id,
    lockedNow: INDICATORS.length - TIERS[idx].chartCount,
    chartsAfter: next.chartCount,
    deepDataAfter: next.deepData,
    action: 'shop', // 买会员去商店
    price: PRICE,
  });
}

/** 用户在图框内换指标/图型时校验：指标须在六格内、图型须在六型内、锁格不可换。 */
function validateChartChoice(tierId, slotIndex, indicatorId, chartType, opts) {
  const slots = chartSlots(tierId, opts);
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= slots.length) {
    return { ok: false, reason: 'slot_out_of_range' };
  }
  if (!slots[slotIndex].unlocked) return { ok: false, reason: 'slot_locked', action: 'shop' };
  if (!INDICATORS.some((x) => x.id === indicatorId)) return { ok: false, reason: 'unknown_indicator' };
  if (!CHART_TYPES.includes(chartType)) return { ok: false, reason: 'unknown_chart_type' };
  return { ok: true };
}

module.exports = { PRICE, TIERS, INDICATORS, CHART_TYPES, tierById, chartSlots, visibleChartCount, upgradeHint, validateChartChoice };
