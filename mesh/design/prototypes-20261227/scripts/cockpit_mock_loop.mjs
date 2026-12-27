// cockpit_mock_loop.mjs — 驾驶舱 mock 闭环纯逻辑样机（本地，未入本体/未部署/不收真钱）
// 四系统口径：驾驶舱内选档购买；支付=会员同一系统；权限开关在会员系统；
// 总线只拉线读判定（wiring_only），不持有判定；会员地址不暴露给用户。
// 价格/档位读配置不写死在页面标记；sellable=0、charging=false，真付款事件一律拒。

export const CONFIG = {
  sellable: 0,
  charging: false,
  currency: "USD",
  // 目录价配置（可改数值不重新发布；页面从此处渲染，不硬编码）
  tiers: [
    { id: "free",     label: "免费", cents: 0,    switches: ["data_headline", "single_chat"] },
    { id: "entry",    label: "入门", cents: 1500, switches: ["data_headline", "single_chat", "data_source_1"] },
    { id: "medium",   label: "中级", cents: 3500, switches: ["data_headline", "single_chat", "data_source_1", "data_api", "group_1"] },
    { id: "advanced", label: "高级", cents: 7000, switches: ["data_headline", "single_chat", "data_source_1", "data_api", "group_1", "deep_data", "matrix_groups"] },
  ],
};

export function tierOf(id, config = CONFIG) {
  return config.tiers.find((t) => t.id === id) || null;
}

export function createState() {
  return {
    level: "free",          // 会员等级（派生自账本事件）
    selectedTier: null,     // 驾驶舱内选档
    ledger: [],             // mock 事件账本（先落账再改状态）
    seenEventIds: new Set(),
    switches: new Set(tierOf("free").switches), // 开关在会员系统内自动开
  };
}

export function selectTier(state, tierId, config = CONFIG) {
  const tier = tierOf(tierId, config);
  if (!tier) return { ok: false, reason: "unknown_tier" };
  state.selectedTier = tierId;
  return { ok: true, tier: tierId, cents: tier.cents, surface: "cockpit_only" };
}

// 总线读判定：只拉线读会员结论验票，fail-closed；判定源在会员系统
export function busVerdict(state, switchId) {
  const allowed = state.switches.has(switchId);
  return {
    allowed,
    reason: allowed ? "switch_open" : "switch_closed",
    level: state.level,
    switch: switchId,
    judge: "membership_system",
    bus_role: "wiring_only",
  };
}

function deriveLevelAndSwitches(state, config) {
  // 等级派生：账本中最高已付档（免费档无需付款事件）
  let best = tierOf("free", config);
  for (const ev of state.ledger) {
    const t = tierOf(ev.tier, config);
    if (t && t.cents >= best.cents) best = t;
  }
  state.level = best.id;
  state.switches = new Set(best.switches); // 付款成功→等级→自动开开关（会员系统内）
}

// mock 付款事件入口：只收 mock，真付款/未知类型一律拒；重复事件幂等
export function applyPaymentEvent(state, ev, config = CONFIG) {
  if (!ev || typeof ev !== "object") return { ok: false, reason: "bad_event" };
  if (ev.type === "real_payment" || ev.type === "checkout") {
    return { ok: false, reason: "real_payment_rejected", sellable: config.sellable, charging: config.charging };
  }
  if (ev.type !== "mock_payment") return { ok: false, reason: "unknown_event_type" };
  if (!ev.event_id) return { ok: false, reason: "missing_event_id" };
  if (state.seenEventIds.has(ev.event_id)) {
    return { ok: true, idempotent: true, level: state.level };
  }
  const tier = tierOf(ev.tier, config);
  if (!tier) return { ok: false, reason: "unknown_tier" };
  if (ev.amount_cents !== tier.cents) return { ok: false, reason: "amount_mismatch_catalog" };
  if (config.sellable !== 0 || config.charging !== false) {
    return { ok: false, reason: "sellable_gate" };
  }
  // 先落账，再派生等级与开关
  state.seenEventIds.add(ev.event_id);
  state.ledger.push({ event_id: ev.event_id, tier: ev.tier, amount_cents: ev.amount_cents, kind: "mock" });
  deriveLevelAndSwitches(state, config);
  return { ok: true, idempotent: false, level: state.level, switches: [...state.switches] };
}

// 免费档：无需付款事件即开通基础开关
export function activateFree(state, config = CONFIG) {
  const free = tierOf("free", config);
  state.level = "free";
  state.switches = new Set(free.switches);
  return { ok: true, level: "free", switches: [...state.switches] };
}

function selftest() {
  let pass = 0, fail = 0;
  const t = (name, cond) => { if (cond) pass++; else { fail++; console.log("FAIL", name); } };

  const s = createState();
  // 选档：中级，目录价读配置
  const sel = selectTier(s, "medium");
  t("select_medium", sel.ok && sel.cents === CONFIG.tiers.find(x => x.id === "medium").cents);
  t("select_surface_cockpit_only", sel.surface === "cockpit_only");
  t("select_unknown_tier_reject", selectTier(s, "platinum").ok === false);

  // 付前拒：中级开关 data_api 未开，总线读判定 fail-closed
  const pre = busVerdict(s, "data_api");
  t("prepay_reject", pre.allowed === false && pre.reason === "switch_closed");
  t("bus_wiring_only", pre.bus_role === "wiring_only" && pre.judge === "membership_system");

  // 真付款事件拒（sellable=0/charging=false）
  const real = applyPaymentEvent(s, { type: "real_payment", event_id: "r1", tier: "medium", amount_cents: 3500 });
  t("real_payment_reject", real.ok === false && real.reason === "real_payment_rejected");
  t("sellable0_charging_false", CONFIG.sellable === 0 && CONFIG.charging === false);
  t("checkout_reject", applyPaymentEvent(s, { type: "checkout", event_id: "c1", tier: "medium", amount_cents: 3500 }).ok === false);

  // 金额与目录不符拒
  t("amount_mismatch_reject", applyPaymentEvent(s, { type: "mock_payment", event_id: "m0", tier: "medium", amount_cents: 1 }).ok === false);
  t("level_unchanged_after_rejects", s.level === "free" && s.ledger.length === 0);

  // mock 后开：事件落账→等级派生→开关自动开→总线读判定放行
  const mock = applyPaymentEvent(s, { type: "mock_payment", event_id: "m1", tier: "medium", amount_cents: 3500 });
  t("mock_ok", mock.ok === true && mock.idempotent === false);
  t("level_derived_medium", s.level === "medium");
  t("switch_auto_open", s.switches.has("data_api") && s.switches.has("group_1"));
  t("bus_allow_after_mock", busVerdict(s, "data_api").allowed === true);
  t("advanced_switch_still_closed", busVerdict(s, "deep_data").allowed === false);

  // 重复事件幂等：账本不增、等级不变
  const dup = applyPaymentEvent(s, { type: "mock_payment", event_id: "m1", tier: "medium", amount_cents: 3500 });
  t("duplicate_idempotent", dup.ok === true && dup.idempotent === true && s.ledger.length === 1 && s.level === "medium");

  // 免费档过：新状态无需付款，基础开关开、高级关
  const f = createState();
  const fr = activateFree(f);
  t("free_tier_pass", fr.ok && f.level === "free" && busVerdict(f, "data_headline").allowed === true);
  t("free_paid_switch_closed", busVerdict(f, "data_api").allowed === false);

  // 配置改价不写死：换配置目录价，选档读新价、旧金额事件拒
  const cfg2 = JSON.parse(JSON.stringify(CONFIG));
  cfg2.tiers.find(x => x.id === "medium").cents = 3900;
  const s2 = createState();
  t("price_from_config", selectTier(s2, "medium", cfg2).cents === 3900);
  t("old_amount_reject_new_catalog", applyPaymentEvent(s2, { type: "mock_payment", event_id: "m9", tier: "medium", amount_cents: 3500 }, cfg2).ok === false);

  console.log(`selftest ${fail === 0 ? "ok" : "FAIL"} pass=${pass} fail=${fail} tiers=${CONFIG.tiers.length} sellable=${CONFIG.sellable} charging=${CONFIG.charging}`);
  process.exit(fail === 0 ? 0 : 1);
}

if (process.argv.includes("--selftest")) selftest();
