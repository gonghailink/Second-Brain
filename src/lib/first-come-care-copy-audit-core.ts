// First-come care copy audit (掌舵人 2026-12-23: 先来的人先被
// 照顾, 我们够大方又够体面; 落地生根后升价不伤老用户). The
// old-user lock copy face exists; this audit cross-checks its
// wording against the renewal-lock rule so copy can never drift
// into a cost leak, a forever-price promise, or numbers that no
// longer match the constants. Drift fails the audit loudly.
// price=null, nothing purchasable.
import { planOldUserLockCopy } from "./old-user-lock-copy-core";
import {
  planRenewalPriceLock,
  LOCKED_RENEWAL_CYCLES,
  MAX_STEP_FRACTION_PER_CYCLE,
  NOTICE_DAYS_REQUIRED,
} from "./renewal-price-lock-core";
import { ANNUAL_GRACE_DAYS } from "./annual-term-core";

const BANNED = ["成本", "几毛", "毛钱", "利润", "池化"];
const FOREVER = ["永远不涨", "终身", "一辈子不涨"];
const KEYS = ["mid_term", "locked_cycles", "capped_step", "notice", "lapse"];

function bad(): never {
  throw new Error("bad_first_come_care_copy_input");
}

export function evaluateFirstComeCareCopy(copy: unknown) {
  if (!copy || typeof copy !== "object") bad();
  const c = copy as Record<string, any>;
  if (!Array.isArray(c.lines)) bad();
  const lock = planRenewalPriceLock();
  const step_pct = Math.round(MAX_STEP_FRACTION_PER_CYCLE * 100);
  const text = (k: string) =>
    String(c.lines.find((l: any) => l && l.key === k)?.text_zh ?? "");
  const all = JSON.stringify(c);
  const checks = [
    { key: "headline_first_come", pass: String(c.headline_zh ?? "").includes("先来") && String(c.headline_zh ?? "").includes("照顾") },
    { key: "subhead_generous_rooted", pass: String(c.subhead_zh ?? "").includes("大方") && String(c.subhead_zh ?? "").includes("落地生根") },
    { key: "five_lines_order", pass: c.lines.length === 5 && c.lines.every((l: any, i: number) => l && l.key === KEYS[i] && typeof l.text_zh === "string" && l.text_zh.length > 0) },
    { key: "numbers_match_constants", pass: text("locked_cycles").includes(String(LOCKED_RENEWAL_CYCLES)) && text("capped_step").includes(`${step_pct}%`) && text("notice").includes(String(NOTICE_DAYS_REQUIRED)) && text("lapse").includes(String(ANNUAL_GRACE_DAYS)) },
    { key: "no_cost_leak", pass: c.cost_exposed === false && BANNED.every((w) => !all.includes(w)) },
    { key: "no_forever_promise", pass: c.forever_price_promised === false && FOREVER.every((w) => !all.includes(w)) },
    { key: "constants_equal_lock_rule", pass: c.locked_renewal_cycles === lock.locked_renewal_cycles && c.max_step_pct_per_cycle === step_pct && c.notice_days_required === lock.notice_days_required && c.lapse_grace_days === lock.lapse_grace_days },
    { key: "no_mid_term_or_auto_raise", pass: lock.mid_term_raise === false && c.auto_raise === false && lock.auto_raise === false && c.requires_approval === true },
    { key: "price_pending_not_purchasable", pass: c.price === null && c.purchasable === false && lock.price === null && lock.purchasable === false },
    { key: "lapse_honest", pass: text("lapse").includes("宽限") && text("lapse").includes("当时价") },
  ];
  return {
    ok: true as const,
    state: "price_pending" as const,
    headline_zh: "先来先照顾 · 文案核查",
    aligned: checks.every((x) => x.pass),
    checks,
    cost_exposed: false,
    auto_raise: false,
    requires_approval: true,
    price: null,
    purchasable: false,
  };
}

export function planFirstComeCareCopyAudit() {
  return evaluateFirstComeCareCopy(planOldUserLockCopy());
}
