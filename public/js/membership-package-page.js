// Package page display client (套餐页展示): four tier cards,
// values from admin tier config — NOT pinned here (掌舵人:
// 所有档次数值不要写死, 改数值不发版). Frontend validates
// shape only: safe-integer quotas, superset monotonic across
// tiers, capacity label derived from quota, checklist/bands
// exact. Invalid config (config_valid=false) must carry all
// quotas null and renders no numbers. Bad payload throws
// fail-closed — anchors never shown as final prices.
(function () {
  "use strict";
  var EXPECTED = [
    { tier: "free", label_zh: "免费档", audience_zh: "普通用户", band: null, data_mode: "headline_shallow",
      checklist: [true, true, false, false, false, false] },
    { tier: "entry", label_zh: "入门档", audience_zh: "个人用户", band: { low: 9, high: 15 }, data_mode: "choose_one_source",
      checklist: [true, true, true, false, false, false] },
    { tier: "medium", label_zh: "中级档", audience_zh: "入门开发者", band: { low: 20, high: 30 }, data_mode: "iot_data_selective_single_buy",
      checklist: [true, true, true, true, false, false] },
    { tier: "advanced", label_zh: "高级档", audience_zh: "有用户体量的开发者和厂商", band: { low: 50, high: 60 }, data_mode: "all_data_by_category_single_buy_api",
      checklist: [true, true, true, true, true, true] },
  ];
  function capLabel(bytes) {
    // Exact only, same rule as backend package-page/numeric
    // face: admin-set bytes never render as floating MB/GB
    // (1025MB is "1025 MB", not "1.0009765625 GB"; non-round
    // bytes show the exact byte count). 改数值不发版.
    var gb = 1024 * 1024 * 1024;
    var mb = 1024 * 1024;
    if (bytes >= gb && (bytes * 10) % gb === 0) {
      var v = bytes / gb;
      return (Number.isInteger(v) ? v : v.toFixed(1)) + " GB";
    }
    if (bytes >= mb && bytes % mb === 0) return (bytes / mb) + " MB";
    return bytes + " 字节";
  }
  var CHECKLIST = [["buy_goods","购买商品"],["single_chat","单聊"],["iot_connect","万物互联"],["group_chat","群聊"],["matrix_group_chat","矩阵群聊"],["data_api","数据接口"]];
  // Invalid reason identity, mirrored from the core single
  // source (same map as the tier-config client): the Chinese
  // reason must pair exact with the reason code, or a tamper
  // (audit_replay_mismatch) could be rendered as a missing
  // config and mislead the admin. Numerics stay configurable.
  var INVALID_REASON_ZH = {
    audit_time_invalid: "审计时间无效",
    config_missing: "数值配置缺失",
    sellable_not_zero: "可售标记异常",
    version_audit_mismatch: "配置版本与审计条数对不上",
    config_shape_invalid: "数值配置结构无效",
    tier_missing: "档位缺失",
    value_invalid: "档位数值无效",
    superset_monotonicity_broken: "高档数值小于低档，违反高档包含低档",
    audit_entry_invalid: "审计记录无效",
    audit_replay_mismatch: "审计回放与现行数值对不上，疑似被私下改动",
  };
  function isQuota(v) { return Number.isSafeInteger(v) && v >= 0; }
  function bad() { throw new Error("bad_package_page_response"); }
  // Exact keys, same rule as addons: ghost sellable/free/
  // discount on the envelope or a card, cta/checklist/band/
  // annual extras must fail closed, never ride beside
  // price=null. Numeric values stay unpinned (改数值不发版).
  var TOP_KEYS = "ok,state,state_zh,config_invalid_reason,config_invalid_reason_zh,summary_zh,current_tier,current_tier_zh,recommended_tier,recommended_tier_zh,recommended_tiers_above,recommended_tiers_above_zh,next_tier,next_tier_zh,tiers_above_current,tiers_above_current_zh,tiers_below_current,tiers_below_current_zh,cards,annual,billing_terms,billing_terms_zh,addons_heading_zh,addon_count,addons_summary_zh,addons,data_packs_heading_zh,data_pack_count,data_packs_summary_zh,data_packs,region_tier,region_tier_zh,region_basis,billing_country,region_needs_classification,pricing_config_version,pricing_valid,config_version,config_version_zh,config_valid,price,purchasable,sellable";
  var CARD_KEYS = "tier,label_zh,audience_zh,audience_line_zh,capacity_label,storage_quota_bytes,iot_device_quota,group_quota,data_source_quota,data_mode,data_line_zh,quota_line_zh,candidate_anchor_band_usd_monthly,anchor_line_zh,anchor_is_final_price,configured_monthly_cents,configured_monthly_price_zh,checklist,checklist_line_zh,recommended,is_current,relation_zh,vs_current_line_zh,monthly_price_cents,term_prices,price_line_zh,cta,trial,order_sku,price,purchasable";
  function validatePackagePage(r) {
    if (!r || Object.keys(r).join(",") !== TOP_KEYS ||
        r.ok !== true || r.price !== null || r.purchasable !== false || r.sellable !== 0) bad();
    if (r.annual !== null &&
        (!r.annual || Object.keys(r.annual).join(",") !== "months_paid,months_used")) bad();
    if (!Array.isArray(r.cards) || r.cards.length !== 4) bad();
    if (r.config_valid === false ? r.annual !== null
        : (!r.annual || r.annual.months_paid !== 10 || r.annual.months_used !== 12)) bad();
    if (typeof r.config_valid !== "boolean") bad();
    // 四档时效 exact: monthly 付1用1, quarterly/semiannual
    // discount pending (months_paid null, never invented),
    // annual 付10用12. A tampered months_paid or ghost
    // discount key fails closed; invalid config exposes none.
    var TERMS = [
      ["monthly", "月付", 1, 1, false, false],
      ["quarterly", "三个月付", null, 3, true, true],
      ["semiannual", "半年付", null, 6, true, true],
      ["annual", "年付", 10, 12, false, true],
    ];
    if (!Array.isArray(r.billing_terms) ||
        r.billing_terms.length !== (r.config_valid === false ? 0 : 4)) bad();
    r.billing_terms.forEach(function (t, j) {
      if (!t || Object.keys(t).join(",") !== "term,label_zh,months_paid,months_granted,discount_pending_pricing,prepaid_future_money,price,purchasable" ||
          t.term !== TERMS[j][0] || t.label_zh !== TERMS[j][1] ||
          t.months_paid !== TERMS[j][2] || t.months_granted !== TERMS[j][3] ||
          t.discount_pending_pricing !== TERMS[j][4] ||
          t.prepaid_future_money !== TERMS[j][5] ||
          t.price !== null || t.purchasable !== false) bad();
    });
    // Terms line mirrors the backend single source exact:
    // granted months named for every term (pending discount
    // must not hide 用3个月/用6个月), invalid config none.
    if (r.billing_terms_zh !== (r.config_valid === false ? null
      : "月付付1用1个月 · 三个月付用3个月折扣待定 · 半年付用6个月折扣待定 · 年付付10用12个月 · 价格待定")) bad();
    // Config version mirrors backend: valid config carries a
    // safe-integer version, invalid carries null — never a
    // string/null version on a valid page (改数值不发版靠版本对账).
    if (r.config_valid ? !isQuota(r.config_version) : r.config_version !== null) bad();
    // Version line mirrors the backend derivation from
    // config_version: values follow admin config (改数值
    // 不发版), so the shown version must reconcile exact —
    // a tampered version line fails closed, invalid config
    // carries none.
    if (r.config_version_zh !== (r.config_valid
      ? "数值配置版本" + r.config_version : null)) bad();
    // Pricing version mirrors backend: valid pricing carries a
    // safe-integer version, corrupt carries null (no fake price).
    if (typeof r.pricing_valid !== "boolean" ||
        (r.pricing_valid ? !isQuota(r.pricing_config_version)
                         : r.pricing_config_version !== null)) bad();
    // Region mirrors billing-country derivation: known tier +
    // label pair exact, basis fixed, classification flag boolean;
    // a tampered cheap tier label fails closed.
    var REGION_ZH = { developed: "发达国家", upper_middle: "中等偏上收入",
      lower_middle: "中等偏下收入", low: "低收入" };
    if (!Object.prototype.hasOwnProperty.call(REGION_ZH, r.region_tier) ||
        r.region_tier_zh !== REGION_ZH[r.region_tier] ||
        r.region_basis !== "billing_country" ||
        typeof r.region_needs_classification !== "boolean" ||
        (r.billing_country !== null &&
         !/^[A-Z]{2}$/.test(r.billing_country))) bad();
    if (r.config_valid === false && r.state !== "config_invalid") bad();
    if (r.config_valid === true && r.state !== "price_pending") bad();
    // State line mirrors the backend single source exact
    // against state: both states are honestly not-on-sale
    // (price=null) — a tampered 已开售 line fails closed.
    if (r.state_zh !== (r.config_valid
      ? "套餐状态：价格待定，尚未开售"
      : "套餐状态：数值配置无效，尚未开售")) bad();
    if (r.config_valid === false &&
        (!Object.prototype.hasOwnProperty.call(INVALID_REASON_ZH, r.config_invalid_reason) ||
         r.config_invalid_reason_zh !== INVALID_REASON_ZH[r.config_invalid_reason])) bad();
    if (r.config_valid === true && r.config_invalid_reason !== null) bad();
    if (r.config_valid === true && r.config_invalid_reason_zh !== null) bad();
    if (r.summary_zh !== (r.config_valid
      ? "四档数值由管理员后台设置，改完即生效，不用重新发布版本"
      : "数值配置无效，套餐数值暂不显示，不露写死数值")) bad();
    // Current tier line mirrors the backend single source
    // exact against current_tier: a tampered line naming a
    // higher tier fails closed. Invalid config still names
    // it (entitlement derivation, not config numerics).
    var CURRENT_ZH = { free: "免费档", entry: "入门档", medium: "中级档", advanced: "高级档" };
    if (!Object.prototype.hasOwnProperty.call(CURRENT_ZH, r.current_tier) ||
        r.current_tier_zh !== "当前套餐：" + CURRENT_ZH[r.current_tier]) bad();
    // Recommended tier mirrors the card badge single source:
    // medium only below it with valid config, honestly null
    // at/above it and invalid config — a tampered top-level
    // recommendation (downgrade push) fails closed.
    var recommend = r.config_valid === true &&
      (r.current_tier === "free" || r.current_tier === "entry");
    if (r.recommended_tier !== (recommend ? "medium" : null) ||
        r.recommended_tier_zh !== (recommend ? "推荐套餐：中级档" : null)) bad();
    // Recommended distance mirrors the backend badge
    // derivation exact against current_tier: free is
    // recommended medium two tiers up, skipping entry — a
    // tampered distance hiding the skip fails closed; no
    // recommendation honestly null.
    var REC_DIST = { free: [2, "推荐套餐在当前之上2档（跳过入门档）"],
      entry: [1, "推荐套餐即下一档"], medium: [null, null], advanced: [null, null] };
    var recDist = r.config_valid === true ? REC_DIST[r.current_tier] : [null, null];
    if (r.recommended_tiers_above !== recDist[0] ||
        r.recommended_tiers_above_zh !== recDist[1]) bad();
    // Next tier mirrors the backend card-order derivation
    // exact against current_tier: the adjacent upgrade path
    // (free→entry even though medium is recommended), or
    // honestly highest at advanced — a tampered skip/downgrade
    // next tier fails closed. Invalid config still names it.
    var NEXT = { free: ["entry", "下一档：入门档"], entry: ["medium", "下一档：中级档"],
      medium: ["advanced", "下一档：高级档"], advanced: [null, "已是最高档"] };
    if (r.next_tier !== NEXT[r.current_tier][0] ||
        r.next_tier_zh !== NEXT[r.current_tier][1]) bad();
    // Tiers-above mirrors the backend card-order derivation
    // exact against current_tier: the upgrade path length
    // (free 3, advanced honestly 0) — a tampered count
    // shortening/lengthening the path fails closed.
    var ABOVE = { free: [3, "还可升3档到高级档"], entry: [2, "还可升2档到高级档"],
      medium: [1, "还可升1档到高级档"], advanced: [0, "已是最高档，无更高档位"] };
    if (r.tiers_above_current !== ABOVE[r.current_tier][0] ||
        r.tiers_above_current_zh !== ABOVE[r.current_tier][1]) bad();
    // Tiers-below mirrors the backend card-order derivation
    // exact against current_tier: the already-included lower
    // set (superset) named in one line — a tampered count
    // hiding included tiers fails closed.
    var BELOW = { free: [0, "无更低档位"], entry: [1, "已包含以下1档：免费档"],
      medium: [2, "已包含以下2档：免费档、入门档"],
      advanced: [3, "已包含以下3档：免费档、入门档、中级档"] };
    if (r.tiers_below_current !== BELOW[r.current_tier][0] ||
        r.tiers_below_current_zh !== BELOW[r.current_tier][1]) bad();
    var current = 0;
    var prev = null;
    r.cards.forEach(function (c, i) {
      var e = EXPECTED[i];
      if (!c || Object.keys(c).join(",") !== CARD_KEYS ||
          c.tier !== e.tier || c.price !== null || c.purchasable !== false) bad();
      if (!c.cta || Object.keys(c.cta).join(",") !== "label_zh,disabled") bad();
      // Order sku mirrors backend gate naming exact per tier
      // (tier:<tier>, free honestly null): a tampered sku
      // ordering a different tier than the card shows fails
      // closed. Entry wired, sale closed: purchasable false.
      if (c.order_sku !== (e.tier === "free" ? null : "tier:" + e.tier)) bad();
      // Advanced trial entry: only advanced card carries it,
      // state pinned to the trial core enum, 7 days, one per
      // account — a tampered eligible_forever fails closed.
      if (e.tier !== "advanced") { if (c.trial !== null) bad(); }
      else {
        var tr = c.trial;
        if (!tr || Object.keys(tr).join(",") !== "state,eligible,trial_days,grant_tier,prior_tier,reclaim_tier,effective_tier,expires_at,label_zh,price,purchasable") bad();
        var TRIAL_LABEL = { eligible: "免费试用高级档7天", active: "高级档试用中，到期自动回收",
          expired: "高级档试用已到期，已回收", used: "已试用过，每账号限一次",
          already_advanced: "已是高级档，无需试用" };
        if (!TRIAL_LABEL[tr.state] || tr.label_zh !== TRIAL_LABEL[tr.state] ||
            tr.trial_days !== 7 || tr.grant_tier !== "advanced" ||
            tr.eligible !== (tr.state === "eligible") ||
            tr.price !== null || tr.purchasable !== false) bad();
        if ((tr.state === "active" || tr.state === "expired")
            ? typeof tr.expires_at !== "string" : tr.expires_at !== null) bad();
      }
      if (c.candidate_anchor_band_usd_monthly !== null &&
          (!c.candidate_anchor_band_usd_monthly ||
           Object.keys(c.candidate_anchor_band_usd_monthly).join(",") !== "low,high")) bad();
      if (typeof c.is_current !== "boolean") bad();
      // Tier name + audience are 定版 structure (群体), pinned
      // exact: a swapped audience must fail closed, not render
      // medium as vendor tier. Numeric values stay unpinned.
      if (c.label_zh !== e.label_zh || c.audience_zh !== e.audience_zh) bad();
      if (c.audience_line_zh !== "适合：" + e.audience_zh) bad();
      if (c.data_mode !== e.data_mode) bad();
      // Data line mirrors the backend single source exact:
      // advanced finite quota keeps 选择性单独购买 (selective
      // single-buy 定版), a tampered/bundled line fails
      // closed; invalid config carries none. Quota unpinned.
      if (c.data_line_zh !== (r.config_valid === false ? null
        : e.tier === "free" ? "数据头条浅层 · 无数据接口"
        : e.tier === "entry" ? "数据源" + c.data_source_quota + "个"
        : e.tier === "medium" ? (c.data_source_quota === null
            ? "物联数据 · 数据源选择性单独购买"
            : "物联数据 · 数据源" + c.data_source_quota + "个 · 选择性单独购买")
        : (c.data_source_quota === null
            ? "全部数据按类型 · 数据源选择性单独购买"
            : "全部数据 · 数据源" + c.data_source_quota + "个 · 选择性单独购买"))) bad();
      if (r.config_valid === false) {
        if (c.capacity_label !== null || c.storage_quota_bytes !== null ||
            c.iot_device_quota !== null || c.group_quota !== null ||
            c.data_source_quota !== null) bad();
      } else {
        if (!isQuota(c.storage_quota_bytes) || c.storage_quota_bytes === 0) bad();
        if (!isQuota(c.iot_device_quota) || !isQuota(c.group_quota)) bad();
        // Data-source quota must match the tier data mode:
        // free headline-only = 0, entry chooses sources = a
        // positive count (admin may raise it), medium/advanced
        // selective = null (unlimited) or a positive count.
        if (e.tier === "free" ? c.data_source_quota !== 0
          : e.tier === "entry" ? !(isQuota(c.data_source_quota) && c.data_source_quota >= 1)
          : !(c.data_source_quota === null ||
              (isQuota(c.data_source_quota) && c.data_source_quota >= 1))) bad();
        if (c.capacity_label !== capLabel(c.storage_quota_bytes)) bad();
        if (prev && (c.storage_quota_bytes < prev.storage_quota_bytes ||
            c.iot_device_quota < prev.iot_device_quota ||
            c.group_quota < prev.group_quota ||
            (c.data_source_quota === null ? Infinity : c.data_source_quota) <
              (prev.data_source_quota === null ? Infinity : prev.data_source_quota))) bad();
        prev = c;
      }
      // Quota line mirrors the backend single source exact:
      // capacity/device/group/data counts the admin set must
      // reconcile with the card fields — a tampered line
      // (999台设备) fails closed; invalid config none.
      if (c.quota_line_zh !== (r.config_valid === false ? null
        : c.capacity_label + " · " + c.iot_device_quota + "台设备 · " +
          c.group_quota + "个群 · " + c.data_line_zh)) bad();
      if (c.anchor_is_final_price !== false) bad();
      var b = c.candidate_anchor_band_usd_monthly;
      if (r.config_valid === false ? b !== null
          : (e.band === null ? b !== null : (!b || b.low !== e.band.low || b.high !== e.band.high))) bad();
      // Anchor line mirrors the backend single source exact:
      // candidate band + annual pair + 价格待定 honesty suffix
      // (free fixed zero, never pending) — a tampered line
      // dropping 价格待定 fails closed; invalid config none.
      if (c.anchor_line_zh !== (r.config_valid === false ? null
        : b ? "参考锚 $" + b.low + "–$" + b.high + "/月 · 年付付10用12 · " +
            (c.configured_monthly_cents === null ? "价格待定" : "尚未开售")
        : "免费")) bad();
      // Configured monthly price mirrors the backend single
      // source exact: free fixed zero, paid null = pending or
      // a positive safe-integer cents the admin set (value
      // unpinned, 改数值不发版) — the Chinese line must
      // reconcile with the cents, a tampered set-price claim
      // fails closed; invalid config carries none.
      if (r.config_valid === false
        ? (c.configured_monthly_cents !== null ||
           c.configured_monthly_price_zh !== null)
        : e.tier === "free"
          ? (c.configured_monthly_cents !== 0 ||
             c.configured_monthly_price_zh !== "月价固定为零")
          : c.configured_monthly_cents === null
            ? c.configured_monthly_price_zh !== "月价待设定"
            : !(isQuota(c.configured_monthly_cents) &&
                c.configured_monthly_cents >= 1 &&
                c.configured_monthly_price_zh ===
                  "月价已设定" + c.configured_monthly_cents +
                  "美分/月（尚未开售）")) bad();
      // Free price is fixed zero, never pending: non-current
      // free card CTA is 免费档, paid cards 价格待定 — a
      // swapped label fails closed.
      // Prices come from the backend quote single source;
      // frontend never computes: term_prices exact shape,
      // monthly mirrors the monthly term, price_line_zh pins
      // exact against the quoted cents (unset = 价格待定,
      // corrupt pricing = all null, no fake price).
      if (r.pricing_valid === false || r.config_valid === false) {
        if (c.monthly_price_cents !== null || c.term_prices !== null ||
            c.price_line_zh !== null) bad();
      } else {
        var QTERMS = [["monthly","月付"],["quarterly","三个月付"],["semiannual","半年付"],["annual","年付"]];
        if (!Array.isArray(c.term_prices) || c.term_prices.length !== 4) bad();
        c.term_prices.forEach(function (x, j) {
          if (!x || Object.keys(x).join(",") !== "term,label_zh,price_cents,pending_zh" ||
              x.term !== QTERMS[j][0] || x.label_zh !== QTERMS[j][1] ||
              !(x.price_cents === null || isQuota(x.price_cents)) ||
              typeof x.pending_zh !== "string") bad();
        });
        if (c.monthly_price_cents !== c.term_prices[0].price_cents) bad();
        if (e.tier === "free" && c.monthly_price_cents !== 0) bad();
        var line = e.tier === "free" ? "免费 · 未开售"
          : c.term_prices.map(function (x) {
              return x.price_cents === null ? x.label_zh + "价格待定"
                : (x.term === "monthly" ? "月价" : x.label_zh) + x.price_cents + "美分";
            }).join(" · ") + " · 未开售";
        if (c.price_line_zh !== line) bad();
      }
      if (!c.cta || c.cta.disabled !== true ||
          c.cta.label_zh !== (c.is_current === true ? "当前套餐"
            : e.tier === "free" ? "免费档"
            : ((r.config_valid === true && c.configured_monthly_cents !== null) || c.monthly_price_cents !== null) ? "尚未开售" : "价格待定")) bad();
      // 推荐 only below medium: advanced users must not be
      // recommended a downgrade, medium users no double badge.
      if (c.recommended !== (r.config_valid === true && e.tier === "medium" &&
          (r.current_tier === "free" || r.current_tier === "entry"))) bad();
      if (!Array.isArray(c.checklist) || c.checklist.length !== 6) bad();
      c.checklist.forEach(function (x, j) {
        if (!x || Object.keys(x).join(",") !== "key,label_zh,included" ||
            x.key !== CHECKLIST[j][0] || x.label_zh !== CHECKLIST[j][1] || x.included !== e.checklist[j]) bad();
      });
      // Checklist line mirrors the backend single source
      // exact against the pinned checklist: a tampered line
      // claiming 数据接口 on free fails closed. Invalid
      // config still names it (features, not numerics).
      var inc = CHECKLIST.filter(function (x, j) { return e.checklist[j]; }).map(function (x) { return x[1]; });
      var exc = CHECKLIST.filter(function (x, j) { return !e.checklist[j]; }).map(function (x) { return x[1]; });
      if (c.checklist_line_zh !== ("包含：" + inc.join("、") +
          (exc.length ? " · 不包含：" + exc.join("、") : ""))) bad();
      // Relation mirrors the backend single source exact
      // against current_tier: lower tiers are already
      // included (superset), never a separate purchase — a
      // tampered relation fails closed. Invalid config
      // still names it (entitlement, not config numerics).
      var curIdx = EXPECTED.findIndex(function (x) { return x.tier === r.current_tier; });
      if (c.relation_zh !== (i === curIdx ? "当前套餐"
        : i < curIdx ? "已包含在当前套餐内" : "高于当前套餐")) bad();
      // Upgrade-gain line mirrors the backend delta derivation
      // exact from card vs current-card quotas: a tampered
      // gain (999台) fails closed; current/lower and invalid
      // config honestly null. Values unpinned (改数值不发版).
      // Feature gain mirrors the pinned checklist diff exact:
      // a dropped/added 新增功能 claim fails closed.
      var cur = r.cards[curIdx];
      var gained = CHECKLIST.filter(function (x, j) {
        return e.checklist[j] && !EXPECTED[curIdx].checklist[j];
      }).map(function (x) { return x[1]; });
      var vsExpected = (r.config_valid === false || i <= curIdx) ? null
        : "比当前多：容量+" + capLabel(c.storage_quota_bytes - cur.storage_quota_bytes) +
          " · 设备+" + (c.iot_device_quota - cur.iot_device_quota) + "台" +
          " · 群+" + (c.group_quota - cur.group_quota) + "个 · " +
          (c.data_source_quota === null
            ? (cur.data_source_quota === null ? "数据源同为不限量" : "数据源不限量")
            : "数据源+" + (c.data_source_quota - cur.data_source_quota) + "个") +
          (gained.length ? " · 新增功能：" + gained.join("、") : "");
      if (c.vs_current_line_zh !== vsExpected) bad();
      if (c.is_current === true) {
        current++;
        if (r.current_tier !== c.tier) bad();
      }
    });
    if (current !== 1) bad();
    if (!Array.isArray(r.addons) || r.addons.length !== (r.config_valid === false ? 0 : 2)) bad();
    // Addon section heading/count mirror the backend: valid
    // config names the extra-charge section, invalid exposes
    // none — a tampered heading/count fails closed.
    if (r.addon_count !== r.addons.length) bad();
    if (r.addons_heading_zh !== (r.config_valid
      ? "附加项 · 另外收费（不含在任何档位内）" : null)) bad();
    // Summary mirrors backend derivation from the addon
    // count: a tampered count-in-words fails closed.
    if (r.addons_summary_zh !== (r.config_valid
      ? "共" + r.addon_count + "项附加项 · 另外收费 · " +
        (r.addons.every(function (x) { return x.configured_monthly_cents != null; })
          ? "尚未开售" : "价格待定") : null)) bad();
    var ADDONS = [
      ["virtual_shop", "虚拟世界店铺", "在虚拟世界开店卖商品", "开店卖商品 · 商家开关单独开通 · 另外收费 · 价格待定", "普通用户可买商品，开店须单独开通商家开关"],
      ["virtual_ads", "广告位", "在虚拟世界投放广告", "投放广告 · 商家开关单独开通 · 另外收费 · 价格待定", "普通用户可买商品，打广告须单独开通商家开关"],
    ];
    var ADDON_KEYS = "sku,label_zh,description_zh,switch_kind,note_zh,eligibility_zh,extra_charge,included_in_tiers,configured_monthly_cents,price_zh,order_sku,price,purchasable,cta";
    r.addons.forEach(function (x, j) {
      // Exact keys: ghost sellable/free/discount or cta extras
      // must fail closed, never ride silently beside price=null.
      if (!x || Object.keys(x).join(",") !== ADDON_KEYS ||
          !x.cta || Object.keys(x.cta).join(",") !== "label_zh,disabled") bad();
      // Shop/ads are extra-charge addons on every tier, never
      // bundled or free: sku/label/description/note/eligibility
      // pinned exact per addon (swapped text lies about what
      // each addon is and who may open it), included_in_tiers
      // must stay empty. CTA stays disabled 价格待定.
      if (x.sku !== ADDONS[j][0] || x.label_zh !== ADDONS[j][1] ||
          x.description_zh !== ADDONS[j][2] ||
          x.switch_kind !== "merchant_paid" ||
          x.note_zh !== ADDONS[j][3] || x.eligibility_zh !== ADDONS[j][4] ||
          x.extra_charge !== true || x.price !== null || x.purchasable !== false ||
          x.order_sku !== x.sku ||
          !(x.configured_monthly_cents === null ||
            (Number.isSafeInteger(x.configured_monthly_cents) && x.configured_monthly_cents > 0)) ||
          x.price_zh !== (x.configured_monthly_cents === null ? "价格待定"
            : x.configured_monthly_cents + "美分/月（尚未开售）") ||
          !x.cta || x.cta.label_zh !== (x.configured_monthly_cents === null ? "价格待定" : "尚未开售") ||
          x.cta.disabled !== true ||
          !Array.isArray(x.included_in_tiers) || x.included_in_tiers.length !== 0) bad();
    });
    // Data-pack single-buy list mirrors backend derivation
    // from pricing config: sorted pack keys, order_sku
    // pack:<key>, price line from monthly_cents, eligibility
    // pinned, free tier not eligible. Corrupt pricing/config
    // lists none; tampered cents/sku fails closed.
    var packsOk = r.config_valid === true && r.pricing_valid === true;
    if (!Array.isArray(r.data_packs) || r.data_pack_count !== r.data_packs.length) bad();
    if (r.data_packs_heading_zh !== (packsOk ? "数据包 · 单独购买（选择性）" : null)) bad();
    if (r.data_packs_summary_zh !== (!packsOk ? null
      : r.data_pack_count === 0 ? "暂无数据包上架 · 管理员设定后显示"
      : "共" + r.data_pack_count + "个数据包 · 单独购买 · 尚未开售")) bad();
    if (!packsOk && r.data_packs.length !== 0) bad();
    var prevPack = null;
    r.data_packs.forEach(function (x) {
      if (!x || Object.keys(x).join(",") !== "pack,order_sku,monthly_cents,price_zh,eligibility_zh,eligible_for_current,price,purchasable,cta" ||
          !x.cta || Object.keys(x.cta).join(",") !== "label_zh,disabled") bad();
      if (typeof x.pack !== "string" || !x.pack || (prevPack !== null && x.pack <= prevPack)) bad();
      prevPack = x.pack;
      if (x.order_sku !== "pack:" + x.pack) bad();
      if (!(x.monthly_cents === null || (Number.isSafeInteger(x.monthly_cents) && x.monthly_cents > 0))) bad();
      if (x.price_zh !== (x.monthly_cents === null ? "价格待定" : x.monthly_cents + "美分/月（尚未开售）")) bad();
      if (x.eligibility_zh !== "入门选1个数据源 · 中级/高级选择性单独购买") bad();
      if (x.eligible_for_current !== (r.current_tier !== "free")) bad();
      if (x.price !== null || x.purchasable !== false || x.cta.disabled !== true ||
          x.cta.label_zh !== (x.monthly_cents === null ? "价格待定" : "尚未开售")) bad();
    });
    return r;
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function renderPackagePage(r) {
    validatePackagePage(r);
    var cards = r.cards.map(function (c) {
      // Render the backend anchor line single source; invalid
      // config carries none and shows no anchor numbers.
      var band = c.anchor_line_zh === null ? "数值配置无效" : c.anchor_line_zh;
      var items = c.checklist.map(function (x) {
        return "<li>" + (x.included ? "✓ " : "— ") + esc(x.label_zh) + "</li>";
      }).join("");
      var badges = (c.is_current ? '<span class="badge lit">当前套餐</span>' : "") +
        (c.recommended ? '<span class="badge">推荐</span>' : "");
      // Render the backend quota line single source; invalid
      // config carries none and shows no numbers.
      var quotaLine = c.quota_line_zh === null
        ? "数值配置无效，暂不显示数值"
        : esc(c.quota_line_zh);
      var bandLine = band;
      // Card CTA identity, same rule as addon rows: three paid
      // cards share the 价格待定 label, so the button aria-label
      // names its tier or a screen reader cannot tell them apart.
      return '<div class="package-card" data-tier="' + esc(c.tier) + '" data-screenshot-card="' + esc(c.tier) + '"><h4>' + esc(c.label_zh) + " " + badges +
        '</h4><div class="relation">' + esc(c.relation_zh) + "</div>" +
        (c.vs_current_line_zh ? '<div class="vs-current">' + esc(c.vs_current_line_zh) + "</div>" : "") + "<div>" + esc(c.audience_line_zh) + "</div><div>" + quotaLine + "</div><div>" + bandLine +
        '</div>' + (c.configured_monthly_price_zh
          ? '<div class="configured-monthly-price">' +
            esc(c.configured_monthly_price_zh) + "</div>" : "") +
        '</div>' + (c.price_line_zh ? '<div class="price-line">' + esc(c.price_line_zh) + "</div>" : "") +
        '<div class="checklist-line">' + esc(c.checklist_line_zh) + "</div><ul>" + items + '</ul><button disabled aria-label="' +
        esc(c.label_zh + " " + c.cta.label_zh) + '"' +
        (c.order_sku ? ' data-order-sku="' + esc(c.order_sku) + '"' : "") +
        '>' + esc(c.cta.label_zh) + "</button>" +
        (c.trial ? (c.trial.eligible
          ? '<button data-trial-apply aria-label="' + esc(c.trial.label_zh) + '">' + esc(c.trial.label_zh) + "</button>"
          : '<div class="trial-state">' + esc(c.trial.label_zh) +
            (c.trial.expires_at ? "（到期 " + esc(c.trial.expires_at) + "）" : "") + "</div>") : "") +
        "</div>";
    }).join("");
    // Heading carries the validated count; each row/button is
    // identified by sku + label so shop and ads never render as
    // two identical anonymous 价格待定 buttons.
    var addons = (r.addons_heading_zh
      ? '<div class="addons-heading">' + esc(r.addons_heading_zh) +
        " · 共" + r.addon_count + "项</div>" +
        '<div class="addons-summary">' + esc(r.addons_summary_zh) + "</div>" : "") +
      r.addons.map(function (x) {
        return '<div class="row" data-addon-sku="' + esc(x.sku) + '"><span>' + esc(x.label_zh) + "</span><span>" +
          esc(x.description_zh) + "</span><span>" + esc(x.note_zh) +
          "</span><span>" + esc(x.eligibility_zh) +
          "</span><span>" + esc(x.price_zh) +
          '</span><button disabled aria-label="' + esc(x.label_zh + " " + x.cta.label_zh) +
          '" data-order-sku="' + esc(x.order_sku) + '">' + esc(x.cta.label_zh) + "</button></div>";
      }).join("");
    var packs = (r.data_packs_heading_zh
      ? '<div class="data-packs-heading">' + esc(r.data_packs_heading_zh) + "</div>" +
        '<div class="data-packs-summary">' + esc(r.data_packs_summary_zh) + "</div>" : "") +
      r.data_packs.map(function (x) {
        return '<div class="row" data-pack="' + esc(x.pack) + '"><span>' + esc(x.pack) + "</span><span>" +
          esc(x.price_zh) + "</span><span>" + esc(x.eligibility_zh) +
          '</span><button disabled aria-label="' + esc(x.pack + " " + x.cta.label_zh) +
          '" data-order-sku="' + esc(x.order_sku) + '">' + esc(x.cta.label_zh) + "</button></div>";
      }).join("");
    return '<div class="package-page" data-screenshot="membership-package-page" data-screenshot-ready="true"><h3>套餐</h3><div>' + esc(r.summary_zh) +
      (r.config_valid === false ? "（" + esc(r.config_invalid_reason_zh) + "）" : "") + "</div>" +
      '<div class="package-state">' + esc(r.state_zh) + "</div>" +
      '<div class="current-tier">' + esc(r.current_tier_zh) + "</div>" +
      '<div class="region-tier">地区档（按账单国家）：' + esc(r.region_tier_zh) +
      (r.region_needs_classification ? "（账单国家待确认，暂按发达国家档）" : "") + "</div>" +
      '<div class="billing-country-form"><label>账单国家（两位代码，如 CN/US）' +
      '<input data-billing-country-input maxlength="2" value="' +
      esc(r.billing_country || "") + '"></label>' +
      '<button data-billing-country-save>保存账单国家</button></div>' +
      (r.recommended_tier_zh ? '<div class="recommended-tier">' + esc(r.recommended_tier_zh) + "</div>" : "") +
      (r.recommended_tiers_above_zh ? '<div class="recommended-distance">' + esc(r.recommended_tiers_above_zh) + "</div>" : "") +
      '<div class="next-tier">' + esc(r.next_tier_zh) + "</div>" +
      '<div class="tiers-above">' + esc(r.tiers_above_current_zh) + "</div>" +
      '<div class="tiers-below">' + esc(r.tiers_below_current_zh) + "</div>" +
      (r.config_version_zh ? '<div class="config-version">' + esc(r.config_version_zh) + "</div>" : "") +
      (r.billing_terms_zh ? '<div class="billing-terms">' + esc(r.billing_terms_zh) + "</div>" : "") +
      cards + addons + packs + "</div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "package_page", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderPackagePage(j.result);
      if (el.querySelectorAll) el.querySelectorAll("[data-order-sku]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          placeOrder(btn.getAttribute("data-order-sku"), fetchFn).then(function (r) {
            if (msgEl) msgEl.textContent = r.message || "暂不可下单";
          }).catch(function () { if (msgEl) msgEl.textContent = "下单入口暂不可用"; });
        });
      });
      if (el.querySelector) {
        var trialBtn = el.querySelector("[data-trial-apply]");
        if (trialBtn) trialBtn.addEventListener("click", function () {
          applyTrial(fetchFn).then(function (r) {
            if (msgEl) msgEl.textContent = r.ok
              ? "高级档试用已开通7天，到期自动回收"
              : (r.message || "试用暂不可申请");
            return mount(el, msgEl, fetchFn);
          }).catch(function () { if (msgEl) msgEl.textContent = "试用入口暂不可用"; });
        });
        var saveBtn = el.querySelector("[data-billing-country-save]");
        var bcInput = el.querySelector("[data-billing-country-input]");
        if (saveBtn && bcInput) saveBtn.addEventListener("click", function () {
          saveBillingCountry(bcInput.value, fetchFn).then(function (r) {
            if (msgEl) msgEl.textContent = r.applied
              ? "账单国家已保存，报价按新地区档派生"
              : "账单国家已由付款核实，不能用自填覆盖";
            return mount(el, msgEl, fetchFn);
          }).catch(function () {
            if (msgEl) msgEl.textContent = "账单国家保存失败，请填两位国家代码";
          });
        });
      }
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "套餐页暂不可用";
    }
  }
  // Order entry wired to the place_order gate: price unset
  // rejects ORDER_PRICE_PENDING, price set still rejects
  // ORDER_NOT_SELLABLE (sellable=0) — response shape pinned
  // fail-closed so a ghost purchasable/order_id beside
  // price=null never renders as a landed order.
  async function placeOrder(sku, fetchFn) {
    var res = await (fetchFn || fetch)("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch", method: "place_order", args: [sku] }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    var r = j.result;
    if (!r || r.price !== null || r.purchasable !== false ||
        (r.ok === false && r.order_id !== null)) bad();
    return r;
  }
  // Billing-country setting wired to set_billing_country: the
  // saved field feeds package_page quotes (region coefficient
  // derives from payment country, never IP). Garbage refuses
  // before fetch; response pinned fail-closed so a ghost
  // purchasable beside price=null never renders as opened.
  async function saveBillingCountry(country, fetchFn) {
    var c = typeof country === "string" ? country.trim().toUpperCase() : "";
    if (!/^[A-Z]{2}$/.test(c)) bad();
    var res = await (fetchFn || fetch)("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch", method: "set_billing_country", args: [c] }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    var r = j.result;
    if (!r || !/^[A-Z]{2}$/.test(r.billing_country || "") ||
        (r.source !== "profile" && r.source !== "payment") ||
        typeof r.applied !== "boolean" ||
        r.region_basis !== "billing_country" ||
        r.price !== null || r.purchasable !== false) bad();
    return r;
  }
  // Trial application wired to trial_apply: grants missing
  // advanced switches 7d, repeat refused server-side.
  // Response pinned fail-closed beside price=null.
  async function applyTrial(fetchFn) {
    var res = await (fetchFn || fetch)("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch", method: "trial_apply", args: [] }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    var r = j.result;
    if (!r || r.price !== null || r.purchasable !== false ||
        (r.ok === true && (r.state !== "active" || r.trial_days !== 7))) bad();
    return r;
  }
  var api = { validatePackagePage: validatePackagePage, renderPackagePage: renderPackagePage, mount: mount, placeOrder: placeOrder, saveBillingCountry: saveBillingCountry, applyTrial: applyTrial };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipPackagePage = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-package-page");
      if (el) mount(el, document.getElementById("cockpit-membership-package-page-msg"));
    });
  }
})();
