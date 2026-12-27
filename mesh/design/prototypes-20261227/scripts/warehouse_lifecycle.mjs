#!/usr/bin/env node
// 用户仓生命周期样机 (S4 liudi-warehouse-lifecycle-s4-1227)
// 定版口径 James 2026-12-23: 全部 Cloudflare (Artifacts 活仓一人一仓 / R2 加密冷仓 / D1 索引);
// 注册自动建免费仓, 付费自动升级付费仓; 真建仓等 James 点头 -> warehouse_created 恒 false;
// 不随意删、不因退费/到期立刻删 (先降级); 主动删号保留 30 天可恢复、到期再删腾免费空间。
// 配额灵活配置不写死 (config 注入, 改数值不改代码); facade_ready 恒 false, price=null, sellable=0。
// 本地样机: 不建真仓、不碰 CF/D1/R2、不接总线、不部署、不收费。

export const DEFAULT_CONFIG = Object.freeze({
  // 演练值, 真值由会员系统灵活设置, 改这里的注入值即可, 逻辑不写死数字
  tiers: Object.freeze({
    free:     Object.freeze({ quotaBytes: 4_000_000 }),
    entry:    Object.freeze({ quotaBytes: 300_000_000 }),
    medium:   Object.freeze({ quotaBytes: 1_000_000_000 }),
    advanced: Object.freeze({ quotaBytes: 10_000_000_000 }),
  }),
  deleteRetentionDays: 30,
});

const DAY_MS = 86_400_000;

function fail(reason) { return { ok: false, reason, facade_ready: false, warehouse_created: false, price: null, sellable: 0 }; }

export class WarehouseLifecycle {
  constructor(config = DEFAULT_CONFIG) {
    if (!config?.tiers?.free || !(config.deleteRetentionDays > 0)) throw new Error("bad_config");
    this.config = config;
    this.warehouses = new Map(); // userId -> record (样机内存, 非真仓)
    this.audit = [];             // 只留审计元数据, 不存用户原始数据
  }

  #log(event, userId, at, detail = {}) {
    this.audit.push({ event, userId, at, ...detail });
  }

  #view(w) {
    return {
      ok: true, userId: w.userId, tier: w.tier, state: w.state,
      quotaBytes: this.config.tiers[w.tier].quotaBytes,
      usedBytes: w.usedBytes,
      overQuota: w.usedBytes > this.config.tiers[w.tier].quotaBytes,
      readOnly: w.state !== "active" || w.usedBytes > this.config.tiers[w.tier].quotaBytes,
      dataRetained: w.state !== "purged",
      recoverableUntil: w.recoverableUntil ?? null,
      warehouse_created: false,            // 样机恒 false: 真建仓等 James 点头
      real_creation_requires_james_nod: true,
      facade_ready: false, accepted: false, purchasable: false,
      price: null, sellable: 0, charging: false,
      storage: "cloudflare:artifacts+r2+d1 (planned, not created)",
    };
  }

  // 注册自动建免费仓 (样机只登记意图, 不真建); 重复注册幂等
  register(userId, at = Date.now()) {
    if (!userId || typeof userId !== "string") return fail("bad_user");
    const existing = this.warehouses.get(userId);
    if (existing && existing.state !== "purged") return { ...this.#view(existing), idempotent: true };
    const w = { userId, tier: "free", state: "active", usedBytes: 0, recoverableUntil: null, deleteRequestedAt: null };
    this.warehouses.set(userId, w);
    this.#log("register_free_warehouse_intent", userId, at, { tier: "free" });
    return this.#view(w);
  }

  // 付费自动升级付费仓 (会员系统判定后调用; 样机不收钱)
  upgrade(userId, tier, at = Date.now()) {
    const w = this.warehouses.get(userId);
    if (!w) return fail("unknown_user");
    if (w.state !== "active") return fail("not_active");
    if (!this.config.tiers[tier] || tier === "free") return fail("bad_tier");
    w.tier = tier;
    this.#log("upgrade", userId, at, { tier });
    return this.#view(w);
  }

  // 到期/退费先降级不删: 数据保留, 超配额只读不删
  downgrade(userId, reason = "expiry", at = Date.now()) {
    const w = this.warehouses.get(userId);
    if (!w) return fail("unknown_user");
    if (w.state !== "active") return fail("not_active");
    if (!["expiry", "refund"].includes(reason)) return fail("bad_reason");
    w.tier = "free"; // usedBytes 不动: 不因退费/到期删数据
    this.#log("downgrade_retain_data", userId, at, { reason });
    return this.#view(w);
  }

  // 样机用量登记 (验超配额只读面); pending_delete/purged 拒写
  recordUsage(userId, usedBytes) {
    const w = this.warehouses.get(userId);
    if (!w) return fail("unknown_user");
    if (w.state !== "active") return fail("not_active");
    if (!(usedBytes >= 0)) return fail("bad_usage");
    w.usedBytes = usedBytes;
    return this.#view(w);
  }

  // 主动删号: 进入 pending_delete, 保留期可恢复
  requestDelete(userId, at = Date.now()) {
    const w = this.warehouses.get(userId);
    if (!w) return fail("unknown_user");
    if (w.state === "pending_delete") return { ...this.#view(w), idempotent: true };
    if (w.state !== "active") return fail("not_active");
    w.state = "pending_delete";
    w.deleteRequestedAt = at;
    w.recoverableUntil = at + this.config.deleteRetentionDays * DAY_MS;
    this.#log("request_delete", userId, at, { recoverableUntil: w.recoverableUntil });
    return this.#view(w);
  }

  // 保留期内恢复; 超期拒
  recover(userId, at = Date.now()) {
    const w = this.warehouses.get(userId);
    if (!w) return fail("unknown_user");
    if (w.state !== "pending_delete") return fail("not_pending_delete");
    if (at >= w.recoverableUntil) return fail("retention_expired");
    w.state = "active"; w.deleteRequestedAt = null; w.recoverableUntil = null;
    this.#log("recover", userId, at);
    return this.#view(w);
  }

  // 到期清理: 未满保留期拒删; 删前二次核对 (仍 pending_delete 且无恢复)
  purge(userId, at = Date.now()) {
    const w = this.warehouses.get(userId);
    if (!w) return fail("unknown_user");
    if (w.state !== "pending_delete") return fail("not_pending_delete");
    if (at < w.recoverableUntil) return fail("retention_not_expired");
    w.state = "purged"; w.usedBytes = 0; // 腾免费空间; 审计元数据保留
    this.#log("purge_after_retention", userId, at);
    return this.#view(w);
  }

  // 每日扫到期件 (样机: 返回到期清单, 逐件 purge 仍走二次核对)
  sweepDue(at = Date.now()) {
    return [...this.warehouses.values()]
      .filter(w => w.state === "pending_delete" && at >= w.recoverableUntil)
      .map(w => w.userId);
  }

  // 管理员不能看别人原始数据: 只回元数据面
  adminView(userId) {
    const w = this.warehouses.get(userId);
    if (!w) return fail("unknown_user");
    const { userId: id, tier, state, quotaBytes, usedBytes, warehouse_created, facade_ready, price, sellable } = this.#view(w);
    return { ok: true, userId: id, tier, state, quotaBytes, usedBytes, warehouse_created, facade_ready, price, sellable, rawData: null, rawDataAccess: "denied" };
  }
}

function selftest() {
  let pass = 0, failN = 0;
  const t = (name, cond) => { if (cond) pass++; else { failN++; console.error("FAIL", name); } };
  const T0 = Date.UTC(2026, 11, 27);
  const lc = new WarehouseLifecycle();

  const r = lc.register("u1", T0);
  t("register_free", r.ok && r.tier === "free" && r.state === "active");
  t("warehouse_created_false", r.warehouse_created === false && r.real_creation_requires_james_nod === true);
  t("facade_ready_false", r.facade_ready === false && r.price === null && r.sellable === 0);
  t("register_idempotent", lc.register("u1", T0).idempotent === true);
  t("bad_user_rejected", lc.register("").ok === false);

  const up = lc.upgrade("u1", "medium", T0);
  t("upgrade_medium", up.ok && up.tier === "medium" && up.quotaBytes === 1_000_000_000);
  t("upgrade_bad_tier", lc.upgrade("u1", "gold", T0).ok === false);
  t("upgrade_free_rejected", lc.upgrade("u1", "free", T0).ok === false);
  t("upgrade_unknown_user", lc.upgrade("ghost", "entry", T0).ok === false);

  lc.recordUsage("u1", 500_000_000);
  const down = lc.downgrade("u1", "refund", T0);
  t("refund_downgrade_retains", down.ok && down.tier === "free" && down.usedBytes === 500_000_000 && down.dataRetained === true);
  t("over_quota_readonly_not_deleted", down.overQuota === true && down.readOnly === true && down.state === "active");
  t("downgrade_bad_reason", lc.downgrade("u1", "punish", T0).ok === false);

  const del = lc.requestDelete("u1", T0);
  t("request_delete_pending", del.ok && del.state === "pending_delete" && del.recoverableUntil === T0 + 30 * DAY_MS);
  t("delete_idempotent", lc.requestDelete("u1", T0).idempotent === true);
  t("write_rejected_pending", lc.recordUsage("u1", 1).ok === false);
  t("purge_before_30d_rejected", lc.purge("u1", T0 + 29 * DAY_MS).ok === false);
  t("sweep_not_due_29d", lc.sweepDue(T0 + 29 * DAY_MS).length === 0);
  const rec = lc.recover("u1", T0 + 29 * DAY_MS);
  t("recover_within_30d", rec.ok && rec.state === "active" && rec.usedBytes === 500_000_000);

  lc.requestDelete("u1", T0);
  t("recover_after_30d_rejected", lc.recover("u1", T0 + 30 * DAY_MS).ok === false);
  t("sweep_due_30d", lc.sweepDue(T0 + 30 * DAY_MS).join() === "u1");
  const purged = lc.purge("u1", T0 + 30 * DAY_MS);
  t("purge_at_30d", purged.ok && purged.state === "purged" && purged.usedBytes === 0 && purged.dataRetained === false);
  t("audit_metadata_retained", lc.audit.some(a => a.event === "purge_after_retention"));
  t("purge_again_rejected", lc.purge("u1", T0 + 31 * DAY_MS).ok === false);

  // 配额灵活配置: 换 config 数值, 逻辑不变
  const lc2 = new WarehouseLifecycle({ tiers: { free: { quotaBytes: 123 }, entry: { quotaBytes: 456 } }, deleteRetentionDays: 7 });
  t("config_quota_flexible", lc2.register("u2", T0).quotaBytes === 123 && lc2.upgrade("u2", "entry", T0).quotaBytes === 456);
  lc2.requestDelete("u2", T0);
  t("config_retention_flexible", lc2.purge("u2", T0 + 7 * DAY_MS).ok === true);

  const av = lc.adminView("u1");
  t("admin_no_raw_data", av.ok && av.rawData === null && av.rawDataAccess === "denied");

  console.log(`selftest ${failN === 0 ? "ok" : "FAIL"} pass=${pass} fail=${failN} warehouse_created=false facade_ready=false sellable=0`);
  if (failN) process.exit(1);
}

if (process.argv.includes("--selftest")) selftest();
else console.log(JSON.stringify(new WarehouseLifecycle().register("demo"), null, 2));
