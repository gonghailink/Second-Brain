// Old-user price-lock copy (掌舵人 2026-12-23: 我们够大方又够
// 体面, 满足虚荣心; 落地生根后升价, 但升价不伤老用户).
// Plain generous wording derived from the renewal-lock constants
// so copy can never drift from the rule: mid-term never rises,
// continuous renewal locks the old price, then a capped step,
// 30d notice, lapse loses the lock. Cost never exposed, no
// fake promise of forever price. price=null, nothing purchasable.
import {
  LOCKED_RENEWAL_CYCLES,
  MAX_STEP_FRACTION_PER_CYCLE,
  NOTICE_DAYS_REQUIRED,
} from "./renewal-price-lock-core";
import { ANNUAL_GRACE_DAYS } from "./annual-term-core";

export function planOldUserLockCopy() {
  const step_pct = Math.round(MAX_STEP_FRACTION_PER_CYCLE * 100);
  return {
    ok: true as const,
    state: "price_pending" as const,
    headline_zh: "老用户锁价 · 先来的人, 先被照顾",
    subhead_zh: "你在母舰落地生根, 我们大方体面: 升价先紧着新用户, 老用户慢慢来",
    lines: [
      { key: "mid_term", text_zh: "已付的周期内绝不涨价, 先收的未来钱说到做到" },
      { key: "locked_cycles", text_zh: `连续续费的老用户, 旧价先锁 ${LOCKED_RENEWAL_CYCLES} 个周期不动` },
      { key: "capped_step", text_zh: `锁定期后也只小步走, 每周期最多涨 ${step_pct}%, 绝不跳涨` },
      { key: "notice", text_zh: `真要调整, 至少提前 ${NOTICE_DAYS_REQUIRED} 天告诉你, 不搞突然袭击` },
      { key: "lapse", text_zh: `到期 ${ANNUAL_GRACE_DAYS} 天宽限内续费锁价还在, 断太久再回来按当时价` },
    ],
    locked_renewal_cycles: LOCKED_RENEWAL_CYCLES,
    max_step_pct_per_cycle: step_pct,
    notice_days_required: NOTICE_DAYS_REQUIRED,
    lapse_grace_days: ANNUAL_GRACE_DAYS,
    forever_price_promised: false,
    cost_exposed: false,
    auto_raise: false,
    requires_approval: true,
    price: null,
    purchasable: false,
  };
}
