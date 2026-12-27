// hotlights_ledger.mjs — 热力四灯台账本地样机（只读订阅，不接生产台账、不部署、不收费）
// 四灯：付费 / 退费 / 续费失败 / 停售。事件先落账、event_id 去重、退款/续费失败 7 天宽限。
// sellable=0 时收费（付费）灯不亮（grey/sellable_zero），沙箱事件与生产灯面分账。
import { pathToFileURL } from "node:url";

export const GRACE_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

export const EVENT_TYPES = new Set([
  "payment_succeeded", "payment_succeeded_dup", "refund_full", "refund_partial",
  "chargeback", "subscription_cancelled", "renewal_failed", "trial_ended",
  "signature_invalid", "out_of_order", "missing_event_reconcile",
  "sales_stopped_reject", "upgrade_downgrade", "dead_letter_alert",
]);

// 沙箱 14 事件（承 pay_webhook.py 清单口径，全部 sandbox:true，假用户假时间）
const T0 = Date.parse("2026-12-27T00:00:00+08:00");
export const SANDBOX_EVENTS = [
  ["payment_succeeded", "u1", 0],
  ["payment_succeeded_dup", "u1", 1], // 同 event_id 重放由回放器改写，见 replaySandbox
  ["refund_full", "u2", 2],
  ["refund_partial", "u3", 3],
  ["chargeback", "u4", 4],
  ["subscription_cancelled", "u5", 5],
  ["renewal_failed", "u6", 6],
  ["trial_ended", "u7", 7],
  ["signature_invalid", "u8", 8],
  ["out_of_order", "u9", 9],
  ["missing_event_reconcile", "u10", 10],
  ["sales_stopped_reject", "u11", 11],
  ["upgrade_downgrade", "u1", 12],
  ["dead_letter_alert", "u12", 13],
].map(([type, user, h], i) => ({
  event_id: `sbx-${String(i + 1).padStart(2, "0")}`,
  type, user, ts: T0 + h * 3600 * 1000, sandbox: true,
}));

export function createLedger(config = {}) {
  const sellable = config.sellable ?? 0;
  const charging = config.charging === true;
  const seen = new Set();          // event_id 去重账
  const rows = [];                  // 落账行（只追加）
  const users = new Map();          // user -> {tier,status,graceUntil,paid}
  const pending = [];               // 乱序待对账
  const isolated = [];              // 验签失败隔离，不入账不点灯
  const subscribers = new Set();
  let salesStopped = config.salesStopped === true;

  const userOf = (id) => {
    if (!users.has(id)) users.set(id, { tier: "free", status: "free", graceUntil: null, paid: false });
    return users.get(id);
  };

  function snapshot(now = Date.now()) {
    const count = (types) => rows.filter((r) => types.includes(r.type));
    const paid = count(["payment_succeeded"]);
    const refunds = count(["refund_full", "refund_partial"]);
    const chargebacks = count(["chargeback"]);
    const renewalFails = count(["renewal_failed"]);
    const stoppedRejects = count(["sales_stopped_reject"]);
    const inGrace = [...users.values()].filter(
      (u) => u.graceUntil !== null && now <= u.graceUntil).length;
    const graceExpired = [...users.values()].filter(
      (u) => u.graceUntil !== null && now > u.graceUntil && u.status === "grace").length;

    // 付费灯：sellable=0 或未开收费时不亮，事件只落账不冒充已收费
    const paidLight = (sellable <= 0 || !charging)
      ? { state: "grey", reason: "sellable_zero", count: paid.length }
      : { state: paid.length ? "on" : "off", reason: paid.length ? "charging" : "no_payment", count: paid.length };

    return {
      sellable, charging, salesStopped,
      lights: {
        paid: { ...paidLight, drill: paid.map((r) => r.event_id) },
        refund: {
          state: chargebacks.length ? "alert" : refunds.length ? "warn" : "off",
          reason: chargebacks.length ? "chargeback_manual" : refunds.length ? "refund_grace" : "none",
          count: refunds.length + chargebacks.length,
          drill: [...refunds, ...chargebacks].map((r) => r.event_id),
        },
        renewal_failed: {
          state: graceExpired ? "alert" : renewalFails.length ? "warn" : "off",
          reason: graceExpired ? "grace_expired_downgrade" : renewalFails.length ? "renewal_grace" : "none",
          count: renewalFails.length,
          drill: renewalFails.map((r) => r.event_id),
        },
        sales_stopped: {
          state: salesStopped || stoppedRejects.length ? "alert" : "off",
          reason: salesStopped ? "sales_stopped_on" : stoppedRejects.length ? "reject_seen" : "none",
          count: stoppedRejects.length,
          drill: stoppedRejects.map((r) => r.event_id),
        },
      },
      grace: { inGrace, graceExpired, graceDays: GRACE_DAYS },
      pendingReconcile: pending.length,
      isolated: isolated.length,
      ledgerRows: rows.length,
      sandboxRows: rows.filter((r) => r.sandbox).length,
    };
  }

  function notify() {
    const snap = snapshot();
    for (const fn of subscribers) fn(structuredClone(snap)); // 只读副本，订阅方改不动台账
  }

  function apply(e) {
    const u = userOf(e.user);
    switch (e.type) {
      case "payment_succeeded":
        u.paid = true; u.tier = e.tier ?? "medium"; u.status = "active"; u.graceUntil = null;
        // 乱序待对账：付款补到后清掉该用户 pending
        for (let i = pending.length - 1; i >= 0; i--)
          if (pending[i].user === e.user) pending.splice(i, 1);
        break;
      case "refund_full":
      case "subscription_cancelled":
      case "renewal_failed":
        u.status = "grace"; u.graceUntil = e.ts + GRACE_DAYS * DAY_MS; // 7 天宽限不立刻断
        break;
      case "refund_partial":
        break; // 部分退款不擅自降档，争议人工
      case "chargeback":
        u.status = "frozen"; // 拒付冻结续费，钱与处罚终裁人工
        break;
      case "trial_ended":
        if (!u.paid) { u.tier = "free"; u.status = "free"; }
        break;
      case "out_of_order":
        pending.push(e); // 退款先于成功等待对账，不先改状态
        break;
      case "sales_stopped_reject":
        salesStopped = true;
        break;
      case "upgrade_downgrade":
        if (e.tier) u.tier = e.tier;
        break;
      default:
        break; // missing_event_reconcile / dead_letter_alert 只落账告警面
    }
  }

  return {
    ingest(e) {
      if (!e || typeof e !== "object") return { ok: false, reason: "event_not_object" };
      if (!e.event_id || !e.type || !e.user || typeof e.ts !== "number")
        return { ok: false, reason: "missing_field" };
      if (!EVENT_TYPES.has(e.type)) return { ok: false, reason: "unknown_type_fail_closed" };
      if (seen.has(e.event_id)) return { ok: true, duplicate: true, event_id: e.event_id };
      seen.add(e.event_id);
      if (e.type === "signature_invalid") { // 验签失败隔离不入账
        isolated.push(e.event_id);
        notify();
        return { ok: true, isolated: true, event_id: e.event_id };
      }
      // payment_succeeded_dup 是重放标记，归一为 payment_succeeded 落账（去重靠 event_id）
      const row = { ...e, type: e.type === "payment_succeeded_dup" ? "payment_succeeded" : e.type };
      rows.push(row);
      apply(row);
      notify();
      return { ok: true, duplicate: false, event_id: e.event_id };
    },
    // 只读订阅：回放/落账后推快照副本；返回退订函数
    subscribe(fn) { subscribers.add(fn); return () => subscribers.delete(fn); },
    lights(now) { return snapshot(now); },
    entitlementAt(user, now = Date.now()) {
      const u = users.get(user);
      if (!u) return { tier: "free", status: "free", allowed: false };
      if (u.status === "frozen") return { tier: u.tier, status: "frozen", allowed: false };
      if (u.status === "grace")
        return now <= u.graceUntil
          ? { tier: u.tier, status: "grace", allowed: true, graceUntil: u.graceUntil }
          : { tier: "free", status: "downgraded", allowed: false, graceUntil: u.graceUntil };
      return { tier: u.tier, status: u.status, allowed: u.status === "active" };
    },
    setSalesStopped(on) { salesStopped = on === true; notify(); },
  };
}

// 沙箱 14 事件回放：第 2 件改写为与第 1 件同 event_id，验去重不重复开通/记账
export function replaySandbox(ledger) {
  const results = [];
  for (const e of SANDBOX_EVENTS) {
    const ev = e.type === "payment_succeeded_dup"
      ? { ...e, event_id: SANDBOX_EVENTS[0].event_id }
      : e;
    results.push(ledger.ingest(ev));
  }
  return results;
}

function selftest() {
  let pass = 0, fail = 0;
  const t = (name, cond) => { if (cond) pass++; else { fail++; console.error("FAIL", name); } };

  const led = createLedger(); // 默认 sellable=0 charging=false
  const snaps = [];
  const unsub = led.subscribe((s) => snaps.push(s));
  const res = replaySandbox(led);
  const now = T0 + 14 * 3600 * 1000;
  const L = led.lights(now);

  t("sandbox14_all_ingested", res.length === 14 && res.every((r) => r.ok));
  t("dup_detected", res[1].duplicate === true);
  t("ledger_rows_12", L.ledgerRows === 12); // 14 - 去重1 - 验签隔离1
  t("sandbox_rows_12", L.sandboxRows === 12);
  t("isolated_1", L.isolated === 1);
  t("paid_light_grey_sellable0", L.lights.paid.state === "grey" && L.lights.paid.reason === "sellable_zero");
  t("paid_count_1_not_dup", L.lights.paid.count === 1);
  t("refund_light_alert_chargeback", L.lights.refund.state === "alert" && L.lights.refund.count === 3);
  t("renewal_light_warn", L.lights.renewal_failed.state === "warn" && L.lights.renewal_failed.count === 1);
  t("sales_stopped_alert", L.lights.sales_stopped.state === "alert" && L.salesStopped === true);
  t("pending_reconcile_1", L.pendingReconcile === 1);
  t("grace_users_in", L.grace.inGrace >= 3 && L.grace.graceDays === 7);
  t("subscribe_notified", snaps.length === 13); // 去重不通知，其余 13 次
  const before = led.lights(now).ledgerRows;
  snaps[snaps.length - 1].ledgerRows = 9999; // 改快照副本不动台账
  t("snapshot_readonly_copy", led.lights(now).ledgerRows === before);
  unsub();
  led.ingest({ event_id: "sbx-99", type: "trial_ended", user: "u7", ts: now, sandbox: true });
  t("unsubscribe_stops", snaps.length === 13);

  // 退款 7 天宽限：期内权益保留，期满降免费
  const refundTs = T0 + 2 * 3600 * 1000;
  t("refund_grace_allowed", led.entitlementAt("u2", refundTs + 6 * DAY_MS).allowed === true);
  const after = led.entitlementAt("u2", refundTs + 7 * DAY_MS + 1);
  t("refund_grace_expired_downgrade", after.allowed === false && after.tier === "free");
  // 续费失败宽限同口径
  const renewTs = T0 + 6 * 3600 * 1000;
  t("renewal_grace_allowed", led.entitlementAt("u6", renewTs + DAY_MS).status === "grace");
  t("renewal_expired_alert", led.lights(renewTs + 8 * DAY_MS).lights.renewal_failed.state === "alert");
  // 拒付冻结、部分退款不降档、试用结束降免费
  t("chargeback_frozen", led.entitlementAt("u4", now).status === "frozen");
  t("partial_refund_no_downgrade", led.entitlementAt("u3", now).status !== "frozen");
  t("trial_ended_free", led.entitlementAt("u7", now).tier === "free");

  // 乱序：付款补到清 pending
  led.ingest({ event_id: "sbx-100", type: "payment_succeeded", user: "u9", ts: now, sandbox: true });
  t("out_of_order_resolved", led.lights(now).pendingReconcile === 0);

  // fail-closed：未知类型/缺字段拒，不静默
  t("unknown_type_rejected", led.ingest({ event_id: "x1", type: "nope", user: "u1", ts: now }).ok === false);
  t("missing_field_rejected", led.ingest({ event_id: "x2", type: "refund_full" }).ok === false);

  // sellable>0 且 charging 时付费灯才亮
  const live = createLedger({ sellable: 1, charging: true });
  t("paid_light_off_no_payment", live.lights(now).lights.paid.state === "off");
  live.ingest({ event_id: "p1", type: "payment_succeeded", user: "u1", ts: now });
  t("paid_light_on_when_sellable", live.lights(now).lights.paid.state === "on");
  const half = createLedger({ sellable: 1, charging: false });
  half.ingest({ event_id: "p1", type: "payment_succeeded", user: "u1", ts: now });
  t("paid_light_grey_not_charging", half.lights(now).lights.paid.state === "grey");

  console.log(`selftest ${fail ? "FAIL" : "ok"} pass=${pass} fail=${fail} lights=4 sandbox_events=14 grace_days=7 sellable=0 charging=false`);
  return fail ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes("--selftest")) process.exit(selftest());
  const led = createLedger();
  replaySandbox(led);
  console.log(JSON.stringify(led.lights(T0 + 14 * 3600 * 1000), null, 2));
}
