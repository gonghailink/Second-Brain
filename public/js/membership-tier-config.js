// Cockpit membership numeric config client (掌舵人 2026-12-23:
// 所有档次的数值都不要写死,后期直接修改数值不需要重新发布
// 版本). Renders whatever values the config face returns —
// this client deliberately does NOT pin expected numbers, or
// an admin change (e.g. medium devices 5 -> 8) would break
// the page. It validates shape only: four tiers in order,
// superset monotonicity, price=null, not purchasable, values
// declared editable / not hardcoded / no release needed.
// Anything else throws fail-closed.
(function () {
  "use strict";
  var ORDER = ["free", "entry", "medium", "advanced"];
  var LABELS = ["免费档", "入门档", "中级档", "高级档"];
  // Audience is identity, not a numeric: pin exact per tier so a
  // swapped audience (medium entry developers shown as volume
  // vendors) fails closed. Numerics stay unpinned/configurable.
  var AUDIENCES = ["普通用户", "个人用户", "入门开发者", "有用户体量的开发者和厂商"];
  var FIELDS = ["storage_quota_bytes", "iot_device_quota", "group_quota", "data_source_quota", "monthly_cents"];
  // Field labels/units are identity too: pin exact per field so
  // swapped labels cannot tell the admin the wrong numeric
  // changed. The values themselves stay configurable.
  var FIELD_LABELS = ["储存容量", "万物互联设备台数", "群数量", "数据源个数", "月价"];
  var FIELD_UNITS = ["字节", "台", "个", "个", "分"];
  // Invalid reason identity, mirrored from the core single
  // source: the Chinese reason must pair exact with the
  // reason code, or a tamper could be rendered as a missing
  // config (or the reverse) and mislead the admin.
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
  function bad() { throw new Error("bad_tier_config_response"); }
  // Mirror backend valueValid: safe integers only (fractional
  // quotas/prices and >2^53 values lose meaning silently);
  // data-source null = unlimited, paid price null = unset and
  // a set paid price must be > 0 (free tier pinned 0 below).
  function quotaOrNull(v) { return v === null || (Number.isSafeInteger(v) && v >= 0); }
  function priceOrNull(v) { return v === null || (Number.isSafeInteger(v) && v > 0); }
  var SUMMARY_ZH = "四档数值可设置：容量、设备台数、群数量、数据源、价格全由管理员后台修改，改完即生效，不用重新发布版本，老用户权益不缩水";
  // Summary carries the four top-level counts (admin parity):
  // pin the exact derived sentence so a tampered count in the
  // summary cannot disagree with the reconciled totals below.
  function summaryZh(r) {
    return SUMMARY_ZH + "；已改" + r.configured_field_count +
      "项，仍默认" + r.unconfigured_field_count +
      "项，曾改" + r.ever_changed_field_count +
      "项，从未改" + r.never_changed_field_count + "项";
  }
  // Mirror the backend strict audit clock: canonical ISO with
  // explicit timezone, a real calendar date, real offsets
  // (-12:00..+14:00), not before 2020 and not in the future
  // (5-minute tolerance). Date.parse alone would render loose
  // or fake stamps ("Dec 23 2026", 2026-02-31, year 2999) as
  // the last-change time.
  function strictAuditTime(at) {
    if (typeof at !== "string") return false;
    var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(\.\d{1,3})?(Z|([+-])(\d{2}):(\d{2}))$/.exec(at);
    if (!m) return false;
    var year = +m[1], month = +m[2], day = +m[3];
    if (month < 1 || month > 12 || +m[4] > 23 || +m[5] > 59 || +m[6] > 59) return false;
    var leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
    var dim = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
    if (day < 1 || day > dim) return false;
    if (m[9]) {
      var off = +m[10] * 60 + +m[11];
      if (+m[11] > 59 || off > (m[9] === "-" ? 720 : 840)) return false;
      // Real zone offsets are quarter hours; +08:37 is a fake
      // zone that silently shifts the audit instant.
      if (off % 15 !== 0) return false;
      // RFC3339 -00:00 is "unknown local offset", not UTC.
      if (m[9] === "-" && off === 0) return false;
    }
    var ms = Date.parse(at);
    // 2020 floor on the instant, not the local calendar fields.
    return isFinite(ms) && ms >= Date.UTC(2020, 0, 1) &&
      ms <= Date.now() + 5 * 60 * 1000;
  }
  // Render the audit instant in Chinese Beijing time. The raw
  // ISO stamp (with its storage offset) is an audit format, not
  // user copy: the same instant written as +08:00 or Z must read
  // identically, and cross-midnight instants must convert by
  // instant, not by the stamp's own calendar fields. Formatting
  // failure fails closed instead of leaking the raw stamp.
  function formatAuditTime(at) {
    var parts;
    try {
      parts = new Intl.DateTimeFormat("zh-CN", {
        timeZone: "Asia/Shanghai",
        year: "numeric", month: "numeric", day: "numeric",
        hour: "2-digit", minute: "2-digit", second: "2-digit",
        hourCycle: "h23",
      }).formatToParts(new Date(Date.parse(at)));
    } catch (e) { bad(); }
    var p = {};
    parts.forEach(function (x) { p[x.type] = x.value; });
    if (!p.year || !p.month || !p.day || !p.hour || !p.minute || !p.second) bad();
    var hour = p.hour === "24" ? "00" : p.hour;
    return p.year + "年" + p.month + "月" + p.day + "日" +
      hour + ":" + p.minute + ":" + p.second + "（北京时间）";
  }
  function validateTierConfig(r) {
    // Invalid config face: backend carries the Chinese reason
    // (tamper vs missing); render that, never fake numbers.
    // Pin the whole invalid shape fail-closed.
    if (r && r.config_valid === false) {
      if (r.ok !== false) bad();
      if (!Object.prototype.hasOwnProperty.call(INVALID_REASON_ZH, r.config_invalid_reason)) bad();
      if (r.config_invalid_reason_zh !== INVALID_REASON_ZH[r.config_invalid_reason]) bad();
      if (!Array.isArray(r.tiers) || r.tiers.length !== 0) bad();
      if (!Array.isArray(r.editable_fields) || r.editable_fields.length !== FIELDS.length) bad();
      r.editable_fields.forEach(function (f, i) {
        if (!f || f.field !== FIELDS[i] || f.label_zh !== FIELD_LABELS[i] ||
            f.unit_zh !== FIELD_UNITS[i] || f.configured !== null ||
            f.configured_tiers !== null || f.configured_tier_count !== null ||
            f.configured_tiers_zh !== null ||
            f.unconfigured_tiers !== null || f.unconfigured_tier_count !== null ||
            f.unconfigured_tiers_zh !== null ||
            f.fixed_tiers !== null || f.fixed_tier_count !== null ||
            f.fixed_tiers_zh !== null ||
            f.editable_tiers !== null || f.editable_tier_count !== null ||
            f.editable_tiers_zh !== null ||
            f.ever_changed_tiers !== null || f.ever_changed_tier_count !== null ||
            f.ever_changed_tiers_zh !== null ||
            f.never_changed_tiers !== null || f.never_changed_tier_count !== null ||
            f.never_changed_tiers_zh !== null) bad();
      });
      ["configured_field_types", "configured_field_type_count",
       "configured_field_types_zh", "unconfigured_field_types",
       "unconfigured_field_type_count", "unconfigured_field_types_zh",
       "config_version", "audit_count", "config_source", "config_source_zh",
       "configured_tier_count", "configured_tiers", "configured_tiers_zh",
       "unconfigured_tiers", "unconfigured_tier_count", "unconfigured_tiers_zh",
       "audit_latest_at", "audit_latest",
       "ever_changed_field_types", "ever_changed_field_type_count",
       "ever_changed_field_types_zh",
       "never_changed_field_types", "never_changed_field_type_count",
       "never_changed_field_types_zh",
       "ever_changed_tiers", "ever_changed_tier_count",
       "ever_changed_tiers_zh", "never_changed_tiers",
       "never_changed_tier_count", "never_changed_tiers_zh",
       "configured_field_count", "configured_fields",
       "configured_fields_zh", "unconfigured_field_count",
       "unconfigured_fields", "unconfigured_fields_zh",
       "ever_changed_field_count", "ever_changed_fields",
       "ever_changed_fields_zh", "never_changed_field_count",
       "never_changed_fields", "never_changed_fields_zh",
       "priced_paid_tiers", "priced_paid_tier_count",
       "priced_paid_tiers_zh", "unpriced_paid_tiers",
       "unpriced_paid_tier_count", "unpriced_paid_tiers_zh",
       "fixed_tier_fields", "fixed_tier_field_count",
       "fixed_tier_fields_zh", "editable_tier_fields",
       "editable_tier_field_count",
       "editable_tier_fields_zh"].forEach(function (k) {
        if (r[k] !== null) bad();
      });
      if (r.values_hardcoded !== false || r.editable_by_admin !== true) bad();
      if (r.change_requires_release !== false) bad();
      if (r.price !== null || r.purchasable !== false || r.sellable !== 0) bad();
      if (r.summary_zh !== "档位数值配置无效，已整面拒绝，不显示任何数值") bad();
      return r;
    }
    if (!r || r.ok !== true || r.config_valid !== true) bad();
    if (r.config_invalid_reason !== null || r.config_invalid_reason_zh !== null) bad();
    if (r.price !== null || r.purchasable !== false || r.sellable !== 0) bad();
    if (r.values_hardcoded !== false || r.editable_by_admin !== true) bad();
    // Valid face carries no invalid reason and the exact
    // configurable/no-release summary, never a tampered one.
    if (r.config_invalid_reason !== null || r.config_invalid_reason_zh !== null) bad();
    if (r.summary_zh !== summaryZh(r)) bad();
    if (r.change_requires_release !== false) bad();
    if (!Number.isInteger(r.config_version) || r.config_version < 0) bad();
    if (!Number.isInteger(r.audit_count) || r.audit_count !== r.config_version) bad();
    // Latest-change timestamp must agree with the audit count:
    // null before any change, a real timestamp afterwards.
    if (r.audit_count === 0) {
      if (r.audit_latest_at !== null) bad();
    } else if (!strictAuditTime(r.audit_latest_at)) bad();
    if (!Array.isArray(r.editable_fields) || r.editable_fields.length !== FIELDS.length) bad();
    r.editable_fields.forEach(function (f, i) { if (!f || f.field !== FIELDS[i] || f.label_zh !== FIELD_LABELS[i] || f.unit_zh !== FIELD_UNITS[i]) bad(); });
    if (r.config_source !== (r.config_version > 0 ? "admin_set" : "default")) bad();
    // Source zh pinned exact to the machine source: default
    // numerics must not render as admin-set (or the reverse
    // after a revert, when values read default again).
    if (r.config_source_zh !== (r.config_source === "admin_set" ?
      "管理员已设定的配置" : "默认配置（尚未修改）")) bad();
    if (!Number.isInteger(r.configured_tier_count) || r.configured_tier_count < 0 || r.configured_tier_count > 4) bad();
    if (!Array.isArray(r.tiers) || r.tiers.length !== 4) bad();
    if (r.tiers.filter(function (t) { return t && t.configured === true; }).length !== r.configured_tier_count) bad();
    if (r.config_version === 0 && r.configured_tier_count !== 0) bad();
    if (!Number.isInteger(r.configured_field_count) || r.configured_field_count < 0 || r.configured_field_count > 20) bad();
    if (r.config_version === 0 && r.configured_field_count !== 0) bad();
    if (r.tiers.reduce(function (n, t) { return n + (t && Number.isInteger(t.configured_field_count) ? t.configured_field_count : -99); }, 0) !== r.configured_field_count) bad();
    // Top-level ever/never totals must reconcile with the
    // per-tier audit marks: ever + never = 20 fields, a
    // currently-configured field is always ever-changed, and
    // version 0 means nothing was ever touched. A tampered
    // total (reverted value hidden as never changed) refuses.
    if (!Number.isInteger(r.ever_changed_field_count) || r.ever_changed_field_count < 0 || r.ever_changed_field_count > 20) bad();
    if (!Number.isInteger(r.never_changed_field_count) || r.never_changed_field_count < 0 || r.never_changed_field_count > 20) bad();
    if (r.ever_changed_field_count + r.never_changed_field_count !== 20) bad();
    if (r.configured_field_count > r.ever_changed_field_count) bad();
    if (r.config_version === 0 && (r.ever_changed_field_count !== 0 || r.never_changed_field_count !== 20)) bad();
    if (r.tiers.reduce(function (n, t) { return n + (t && Number.isInteger(t.ever_changed_field_count) ? t.ever_changed_field_count : -99); }, 0) !== r.ever_changed_field_count) bad();
    if (r.tiers.reduce(function (n, t) { return n + (t && Number.isInteger(t.never_changed_field_count) ? t.never_changed_field_count : -99); }, 0) !== r.never_changed_field_count) bad();
    var lastPriced = null;
    var lastPricedDefault = null;
    r.tiers.forEach(function (t, i) {
      if (!t || t.tier !== ORDER[i] || t.label_zh !== LABELS[i]) bad();
      if (t.audience_zh !== AUDIENCES[i]) bad();
      if (t.price !== null || t.purchasable !== false) bad();
      if (typeof t.configured !== "boolean") bad();
      if (!Array.isArray(t.configured_fields) || !Number.isInteger(t.configured_field_count)) bad();
      if (t.configured_field_count !== t.configured_fields.length) bad();
      if (t.configured !== (t.configured_fields.length > 0)) bad();
      var lastIdx = -1;
      t.configured_fields.forEach(function (f) { var idx = FIELDS.indexOf(f); if (idx <= lastIdx) bad(); lastIdx = idx; });
      // Free monthly price is fixed zero and free has no data
      // interface in the core: the face must mark both fixed
      // (never editable, never configured), paid tiers keep
      // every numeric admin-settable within tier identity.
      var wantFixed = i === 0 ? ["data_source_quota", "monthly_cents"] : [];
      var wantEditable = FIELDS.filter(function (f) { return wantFixed.indexOf(f) < 0; });
      if (JSON.stringify(t.fixed_fields) !== JSON.stringify(wantFixed)) bad();
      if (JSON.stringify(t.editable_field_names) !== JSON.stringify(wantEditable)) bad();
      // Fixed/editable count + Chinese names are backend
      // single-source like every other per-tier list: pin
      // exact, never render a hardcoded fixed claim.
      if (t.fixed_field_count !== wantFixed.length) bad();
      if (t.fixed_fields_zh !== wantFixed.map(function (f) { return FIELD_LABELS[FIELDS.indexOf(f)]; }).join("、")) bad();
      if (t.editable_field_count !== wantEditable.length) bad();
      if (t.editable_fields_zh !== wantEditable.map(function (f) { return FIELD_LABELS[FIELDS.indexOf(f)]; }).join("、")) bad();
      if (t.configured_fields.some(function (f) { return wantFixed.indexOf(f) >= 0; })) bad();
      // Per-tier still-default complement must be exact, never
      // a second truth the admin could be misled by.
      var wantDefaultFields = FIELDS.filter(function (f) { return t.configured_fields.indexOf(f) < 0; });
      if (JSON.stringify(t.unconfigured_fields) !== JSON.stringify(wantDefaultFields)) bad();
      if (t.unconfigured_field_count !== wantDefaultFields.length) bad();
      // Configured / still-default Chinese names are backend
      // single-source like ever/never names: pin exact, never
      // rebuild from a frontend label map that can drift.
      if (t.configured_fields_zh !== t.configured_fields.map(function (f) { return FIELD_LABELS[FIELDS.indexOf(f)]; }).join("、")) bad();
      if (t.unconfigured_fields_zh !== wantDefaultFields.map(function (f) { return FIELD_LABELS[FIELDS.indexOf(f)]; }).join("、")) bad();
      // Ever-changed (audit history) must be an ordered subset
      // covering every currently-configured field, never a
      // fixed field: a value reverted to default stays visible
      // as changed-before, not "never changed".
      if (!Array.isArray(t.ever_changed_fields)) bad();
      var everIdx = -1;
      t.ever_changed_fields.forEach(function (f) {
        var idx = FIELDS.indexOf(f);
        if (idx <= everIdx || wantFixed.indexOf(f) >= 0) bad();
        everIdx = idx;
      });
      if (t.ever_changed_field_count !== t.ever_changed_fields.length) bad();
      if (t.ever_changed_fields_zh !== t.ever_changed_fields.map(function (f) { return FIELD_LABELS[FIELDS.indexOf(f)]; }).join("、")) bad();
      if (t.configured_fields.some(function (f) {
        return t.ever_changed_fields.indexOf(f) < 0;
      })) bad();
      // Per-tier never-changed complement must be exact.
      var wantNeverFields = FIELDS.filter(function (f) { return t.ever_changed_fields.indexOf(f) < 0; });
      if (JSON.stringify(t.never_changed_fields) !== JSON.stringify(wantNeverFields)) bad();
      if (t.never_changed_field_count !== wantNeverFields.length) bad();
      if (t.never_changed_fields_zh !== wantNeverFields.map(function (f) { return FIELD_LABELS[FIELDS.indexOf(f)]; }).join("、")) bad();
      if (!Number.isSafeInteger(t.storage_quota_bytes) || t.storage_quota_bytes <= 0) bad();
      if (!Number.isSafeInteger(t.iot_device_quota) || t.iot_device_quota < 0) bad();
      if (!Number.isSafeInteger(t.group_quota) || t.group_quota < 0) bad();
      if (!quotaOrNull(t.data_source_quota)) bad();
      if (i === 0 ? t.price_cents !== 0 : !priceOrNull(t.price_cents)) bad();
      if (i === 0 && t.data_source_quota !== 0) bad();
      if (i === 1 && !(Number.isSafeInteger(t.data_source_quota) && t.data_source_quota >= 1)) bad();
      if (i > 1 && !(t.data_source_quota === null || (Number.isSafeInteger(t.data_source_quota) && t.data_source_quota >= 1))) bad();
      // Default values must ride beside current values with
      // the exact field shape and tier identity, and the
      // configured marks must be exactly the fields whose
      // current value differs from default — a tampered
      // default matching current (or a hidden change) fails
      // closed. Defaults are starting values, not pinned
      // numbers: any monotonic default set passes.
      var dv = t.default_values;
      if (!dv || typeof dv !== "object" || Array.isArray(dv)) bad();
      if (JSON.stringify(Object.keys(dv)) !== JSON.stringify(FIELDS)) bad();
      if (!Number.isSafeInteger(dv.storage_quota_bytes) || dv.storage_quota_bytes <= 0) bad();
      if (!Number.isSafeInteger(dv.iot_device_quota) || dv.iot_device_quota < 0) bad();
      if (!Number.isSafeInteger(dv.group_quota) || dv.group_quota < 0) bad();
      if (!quotaOrNull(dv.data_source_quota)) bad();
      if (i === 0 ? dv.monthly_cents !== 0 : !priceOrNull(dv.monthly_cents)) bad();
      if (i === 0 && dv.data_source_quota !== 0) bad();
      if (i === 1 && !(Number.isSafeInteger(dv.data_source_quota) && dv.data_source_quota >= 1)) bad();
      if (i > 1 && !(dv.data_source_quota === null || (Number.isSafeInteger(dv.data_source_quota) && dv.data_source_quota >= 1))) bad();
      FIELDS.forEach(function (f) {
        var cur = f === "monthly_cents" ? t.price_cents : t[f];
        if ((cur !== dv[f]) !== (t.configured_fields.indexOf(f) >= 0)) bad();
      });
      if (i > 0) {
        var lo = r.tiers[i - 1];
        // superset monotonicity: higher tier never below lower
        if (t.storage_quota_bytes < lo.storage_quota_bytes) bad();
        if (t.iot_device_quota < lo.iot_device_quota) bad();
        if (t.group_quota < lo.group_quota) bad();
        var loQ = lo.data_source_quota === null ? Infinity : lo.data_source_quota;
        var hiQ = t.data_source_quota === null ? Infinity : t.data_source_quota;
        if (hiQ < loQ) bad();
        // Priced tiers stay ordered across an unpriced middle
        // tier (entry 3000 / medium unset / advanced 1000 is
        // an inversion, mirroring backend monotonic()).
        if (lo.price_cents !== null) lastPriced = lo.price_cents;
        if (t.price_cents !== null && lastPriced !== null && t.price_cents < lastPriced) bad();
        // Defaults obey the same superset monotonicity.
        var ldv = lo.default_values;
        if (dv.storage_quota_bytes < ldv.storage_quota_bytes) bad();
        if (dv.iot_device_quota < ldv.iot_device_quota) bad();
        if (dv.group_quota < ldv.group_quota) bad();
        var loDQ = ldv.data_source_quota === null ? Infinity : ldv.data_source_quota;
        var hiDQ = dv.data_source_quota === null ? Infinity : dv.data_source_quota;
        if (hiDQ < loDQ) bad();
        if (ldv.monthly_cents !== null) lastPricedDefault = ldv.monthly_cents;
        if (dv.monthly_cents !== null && lastPricedDefault !== null && dv.monthly_cents < lastPricedDefault) bad();
      }
    });
    // Latest change named exact (admin parity): null before
    // any change; afterwards the audit tail field/tier/field
    // zh/old/new/at/summary must reconcile, new_value must
    // be the current tier value (audit replay), and no
    // actor/reason may ride the cockpit face (exact keys).
    if (r.audit_count === 0) {
      if (r.audit_latest !== null) bad();
    } else {
      var al = r.audit_latest;
      if (!al || typeof al !== "object" || Array.isArray(al)) bad();
      if (JSON.stringify(Object.keys(al)) !== JSON.stringify(
        ["field", "tier_zh", "field_zh", "old_value", "new_value", "at", "summary_zh"])) bad();
      var alParts = typeof al.field === "string" ? al.field.split(":") : [];
      var alTier = ORDER.indexOf(alParts[0]);
      var alField = FIELDS.indexOf(alParts[1]);
      if (alParts.length !== 2 || alTier < 0 || alField < 0) bad();
      if (alTier === 0 && (alParts[1] === "data_source_quota" || alParts[1] === "monthly_cents")) bad();
      if (al.tier_zh !== LABELS[alTier] || al.field_zh !== FIELD_LABELS[alField]) bad();
      if (al.at !== r.audit_latest_at) bad();
      if (al.old_value === al.new_value) bad();
      [al.old_value, al.new_value].forEach(function (v) {
        if (alParts[1] === "storage_quota_bytes") {
          if (!Number.isSafeInteger(v) || v <= 0) bad();
        } else if (alParts[1] === "monthly_cents") {
          if (!priceOrNull(v)) bad();
        } else if (!quotaOrNull(v)) bad();
      });
      var alCur = alParts[1] === "monthly_cents"
        ? r.tiers[alTier].price_cents : r.tiers[alTier][alParts[1]];
      if (al.new_value !== alCur) bad();
      var alZh = function (v) {
        if (v === null) return alParts[1] === "data_source_quota" ? "不限" : "未定";
        return alParts[1] === "storage_quota_bytes" ? cap(v) : String(v);
      };
      if (al.summary_zh !== "最近改动：" + al.tier_zh + "·" + al.field_zh +
          " " + alZh(al.old_value) + " 改为 " + alZh(al.new_value)) bad();
    }
    // Field-level summary must be exactly derived from the
    // per-tier configured_fields marks, never a second truth.
    var wantTypes = FIELDS.filter(function (f) {
      return r.tiers.some(function (t) { return t.configured_fields.indexOf(f) >= 0; });
    });
    if (!Array.isArray(r.configured_field_types) ||
        JSON.stringify(r.configured_field_types) !== JSON.stringify(wantTypes)) bad();
    if (r.configured_field_type_count !== wantTypes.length) bad();
    var wantZh = wantTypes.map(function (f) {
      return r.editable_fields[FIELDS.indexOf(f)].label_zh;
    }).join("、");
    if (r.configured_field_types_zh !== wantZh) bad();
    var wantDefault = FIELDS.filter(function (f) { return wantTypes.indexOf(f) < 0; });
    if (!Array.isArray(r.unconfigured_field_types) ||
        JSON.stringify(r.unconfigured_field_types) !== JSON.stringify(wantDefault)) bad();
    if (r.unconfigured_field_type_count !== wantDefault.length) bad();
    var wantDefaultZh = wantDefault.map(function (f) {
      return r.editable_fields[FIELDS.indexOf(f)].label_zh;
    }).join("、");
    if (r.unconfigured_field_types_zh !== wantDefaultZh) bad();
    // Tier-level summary must be exactly derived from the
    // per-tier configured marks, never a second truth.
    var wantCfgTiers = ORDER.filter(function (tier, i) { return r.tiers[i].configured === true; });
    if (JSON.stringify(r.configured_tiers) !== JSON.stringify(wantCfgTiers)) bad();
    if (r.configured_tiers_zh !== wantCfgTiers.map(function (t) { return LABELS[ORDER.indexOf(t)]; }).join("、")) bad();
    var wantDefTiers = ORDER.filter(function (tier, i) { return r.tiers[i].configured !== true; });
    if (JSON.stringify(r.unconfigured_tiers) !== JSON.stringify(wantDefTiers)) bad();
    if (r.unconfigured_tier_count !== wantDefTiers.length) bad();
    if (r.unconfigured_tiers_zh !== wantDefTiers.map(function (t) { return LABELS[ORDER.indexOf(t)]; }).join("、")) bad();
    var wantEver = FIELDS.filter(function (f) {
      return r.tiers.some(function (t) { return t.ever_changed_fields.indexOf(f) >= 0; });
    });
    if (!Array.isArray(r.ever_changed_field_types) ||
        JSON.stringify(r.ever_changed_field_types) !== JSON.stringify(wantEver)) bad();
    if (r.ever_changed_field_type_count !== wantEver.length) bad();
    var wantEverZh = wantEver.map(function (f) {
      return r.editable_fields[FIELDS.indexOf(f)].label_zh;
    }).join("、");
    if (r.ever_changed_field_types_zh !== wantEverZh) bad();
    // Never-changed field types are the exact complement: a
    // reverted field stays ever-changed, never re-enters here.
    var wantNever = FIELDS.filter(function (f) { return wantEver.indexOf(f) < 0; });
    if (!Array.isArray(r.never_changed_field_types) ||
        JSON.stringify(r.never_changed_field_types) !== JSON.stringify(wantNever)) bad();
    if (r.never_changed_field_type_count !== wantNever.length) bad();
    var wantNeverZh = wantNever.map(function (f) {
      return r.editable_fields[FIELDS.indexOf(f)].label_zh;
    }).join("、");
    if (r.never_changed_field_types_zh !== wantNeverZh) bad();
    // Audit history and ever-changed must agree: no audit, no
    // ever-changed; any audit entry changed some field.
    if ((r.audit_count === 0) !== (wantEver.length === 0)) bad();
    // Tier-level ever/never derived exactly from per-tier
    // ever-changed marks: a reverted tier is ever-changed,
    // never silently never-touched.
    var wantEverTiers = ORDER.filter(function (tier, i) {
      return r.tiers[i].ever_changed_field_count > 0;
    });
    if (JSON.stringify(r.ever_changed_tiers) !== JSON.stringify(wantEverTiers)) bad();
    if (r.ever_changed_tier_count !== wantEverTiers.length) bad();
    if (r.ever_changed_tiers_zh !== wantEverTiers.map(function (t) { return LABELS[ORDER.indexOf(t)]; }).join("、")) bad();
    var wantNeverTiers = ORDER.filter(function (tier, i) {
      return r.tiers[i].ever_changed_field_count === 0;
    });
    if (JSON.stringify(r.never_changed_tiers) !== JSON.stringify(wantNeverTiers)) bad();
    if (r.never_changed_tier_count !== wantNeverTiers.length) bad();
    if (r.never_changed_tiers_zh !== wantNeverTiers.map(function (t) { return LABELS[ORDER.indexOf(t)]; }).join("、")) bad();
    // Top-level all-tier field lists must be exactly the
    // per-tier marks flattened tier:field with 档位·字段 zh,
    // counts from list lengths: a tampered list naming a
    // changed field the marks deny (or hiding a reverted
    // ever-changed field) refuses fail-closed.
    function wantTop(pick) {
      var fields = [], zh = [];
      r.tiers.forEach(function (t, i) {
        pick(t).forEach(function (f) {
          fields.push(ORDER[i] + ":" + f);
          zh.push(LABELS[i] + "·" + FIELD_LABELS[FIELDS.indexOf(f)]);
        });
      });
      return { fields: fields, zh: zh.join("、") };
    }
    var topCfg = wantTop(function (t) { return t.configured_fields; });
    var topUnc = wantTop(function (t) { return t.unconfigured_fields; });
    var topEver = wantTop(function (t) { return t.ever_changed_fields; });
    var topNever = wantTop(function (t) { return t.never_changed_fields; });
    if (JSON.stringify(r.configured_fields) !== JSON.stringify(topCfg.fields)) bad();
    if (r.configured_fields_zh !== topCfg.zh) bad();
    if (r.configured_field_count !== topCfg.fields.length) bad();
    if (JSON.stringify(r.unconfigured_fields) !== JSON.stringify(topUnc.fields)) bad();
    if (r.unconfigured_fields_zh !== topUnc.zh) bad();
    if (r.unconfigured_field_count !== topUnc.fields.length) bad();
    if (JSON.stringify(r.ever_changed_fields) !== JSON.stringify(topEver.fields)) bad();
    if (r.ever_changed_fields_zh !== topEver.zh) bad();
    if (r.ever_changed_field_count !== topEver.fields.length) bad();
    if (JSON.stringify(r.never_changed_fields) !== JSON.stringify(topNever.fields)) bad();
    if (r.never_changed_fields_zh !== topNever.zh) bad();
    if (r.never_changed_field_count !== topNever.fields.length) bad();
    // Priced vs unpriced paid tiers exactly from per-tier
    // price_cents: a footer claiming 价格待定 after monthly
    // numerics are set (or hiding an unpriced tier) refuses.
    var wantPriced = ORDER.slice(1).filter(function (tier, i) {
      return r.tiers[i + 1].price_cents !== null;
    });
    var wantUnpriced = ORDER.slice(1).filter(function (tier, i) {
      return r.tiers[i + 1].price_cents === null;
    });
    if (JSON.stringify(r.priced_paid_tiers) !== JSON.stringify(wantPriced)) bad();
    if (r.priced_paid_tier_count !== wantPriced.length) bad();
    if (r.priced_paid_tiers_zh !== wantPriced.map(function (t) { return LABELS[ORDER.indexOf(t)]; }).join("、")) bad();
    if (JSON.stringify(r.unpriced_paid_tiers) !== JSON.stringify(wantUnpriced)) bad();
    if (r.unpriced_paid_tier_count !== wantUnpriced.length) bad();
    if (r.unpriced_paid_tiers_zh !== wantUnpriced.map(function (t) { return LABELS[ORDER.indexOf(t)]; }).join("、")) bad();
    // Top-level fixed/editable lists exactly the per-tier
    // marks flattened: a footer claiming free price fixed
    // (or hiding an editable numeric) refuses fail-closed.
    var topFixed = wantTop(function (t) { return t.fixed_fields; });
    var topEditable = wantTop(function (t) { return t.editable_field_names; });
    if (JSON.stringify(r.fixed_tier_fields) !== JSON.stringify(topFixed.fields)) bad();
    if (r.fixed_tier_field_count !== topFixed.fields.length) bad();
    if (r.fixed_tier_fields_zh !== topFixed.zh) bad();
    if (JSON.stringify(r.editable_tier_fields) !== JSON.stringify(topEditable.fields)) bad();
    if (r.editable_tier_field_count !== topEditable.fields.length) bad();
    if (r.editable_tier_fields_zh !== topEditable.zh) bad();
    if (r.fixed_tier_field_count + r.editable_tier_field_count !== 20) bad();
    r.editable_fields.forEach(function (f) {
      var wantTiers = ORDER.filter(function (tier, i) {
        return r.tiers[i].configured_fields.indexOf(f.field) >= 0;
      });
      if (f.configured !== (wantTiers.length > 0)) bad();
      if (JSON.stringify(f.configured_tiers) !== JSON.stringify(wantTiers)) bad();
      if (f.configured_tier_count !== wantTiers.length) bad();
      if (f.configured_tiers_zh !== wantTiers.map(function (t) { return LABELS[ORDER.indexOf(t)]; }).join("、")) bad();
      var wantUncTiers = ORDER.filter(function (tier, i) {
        return r.tiers[i].configured_fields.indexOf(f.field) < 0;
      });
      if (JSON.stringify(f.unconfigured_tiers) !== JSON.stringify(wantUncTiers)) bad();
      if (f.unconfigured_tier_count !== wantUncTiers.length) bad();
      if (f.unconfigured_tiers_zh !== wantUncTiers.map(function (t) { return LABELS[ORDER.indexOf(t)]; }).join("、")) bad();
      // Fixed/editable tiers per field, derived from the
      // per-tier marks: monthly price is fixed in free only.
      var wantFixedTiers = ORDER.filter(function (tier, i) {
        return r.tiers[i].fixed_fields.indexOf(f.field) >= 0;
      });
      var wantEditableTiers = ORDER.filter(function (tier, i) {
        return r.tiers[i].editable_field_names.indexOf(f.field) >= 0;
      });
      if (JSON.stringify(f.fixed_tiers) !== JSON.stringify(wantFixedTiers)) bad();
      if (f.fixed_tier_count !== wantFixedTiers.length) bad();
      if (f.fixed_tiers_zh !== wantFixedTiers.map(function (t) { return LABELS[ORDER.indexOf(t)]; }).join("、")) bad();
      if (JSON.stringify(f.editable_tiers) !== JSON.stringify(wantEditableTiers)) bad();
      if (f.editable_tier_count !== wantEditableTiers.length) bad();
      if (f.editable_tiers_zh !== wantEditableTiers.map(function (t) { return LABELS[ORDER.indexOf(t)]; }).join("、")) bad();
      // Per-field ever-changed tiers, derived from the per-tier
      // audit marks: reverted-to-default must not read untouched.
      var wantEverTiers = ORDER.filter(function (tier, i) {
        return r.tiers[i].ever_changed_fields.indexOf(f.field) >= 0;
      });
      if (JSON.stringify(f.ever_changed_tiers) !== JSON.stringify(wantEverTiers)) bad();
      if (f.ever_changed_tier_count !== wantEverTiers.length) bad();
      if (f.ever_changed_tiers_zh !== wantEverTiers.map(function (t) { return LABELS[ORDER.indexOf(t)]; }).join("、")) bad();
      // Per-field never-changed tiers: exact complement of
      // ever-changed, derived from the same audit marks.
      var wantNeverTiers = ORDER.filter(function (tier, i) {
        return r.tiers[i].ever_changed_fields.indexOf(f.field) < 0;
      });
      if (JSON.stringify(f.never_changed_tiers) !== JSON.stringify(wantNeverTiers)) bad();
      if (f.never_changed_tier_count !== wantNeverTiers.length) bad();
      if (f.never_changed_tiers_zh !== wantNeverTiers.map(function (t) { return LABELS[ORDER.indexOf(t)]; }).join("、")) bad();
    });
    return r;
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function cap(bytes) {
    // Exact only, same rule as backend numeric/package faces:
    // 0.1GB steps keep the short GB label (1.5 GB, not 1536M),
    // whole MB short, anything else the exact byte count.
    // Never render a long float or rounded capacity.
    var gb = 1024 * 1024 * 1024;
    var mb = 1024 * 1024;
    if (bytes >= gb && (bytes * 10) % gb === 0) {
      var v = bytes / gb;
      return (Number.isInteger(v) ? v : v.toFixed(1)) + " GB";
    }
    if (bytes >= mb && bytes % mb === 0) return (bytes / mb) + " MB";
    return bytes + " 字节";
  }
  function renderTierConfig(r) {
    validateTierConfig(r);
    if (r.config_valid === false) {
      return '<div class="tier-config"><h3>四档数值可设置</h3>' +
        '<div class="row"><span>档位数值配置无效（' +
        esc(r.config_invalid_reason_zh) +
        "）· 不显示任何数值 · 数值仍可设置不写死</span>" +
        "<span>价格待定</span></div></div>";
    }
    var labelByField = {};
    r.editable_fields.forEach(function (f) { labelByField[f.field] = f.label_zh; });
    var rows = r.tiers.map(function (t, i) {
      var data = t.data_source_quota === null ? "数据源不限量选择性单买" : "数据源" + t.data_source_quota + "个";
      // Monthly price is an admin-settable numeric like the
      // rest: render its exact cents value (free fixed zero,
      // paid unset vs set), never a blanket 价格待定 that hides
      // a set price. Set still means 未开售: top price=null,
      // sellable=0, purchasable=false are pinned above.
      var priceZh = i === 0 ? "月价0分（固定）" :
        t.price_cents === null ? "月价未设置 · 价格待定" :
        "月价已设置" + t.price_cents + "分（未开售）";
      return '<div class="row"><span>' + esc(t.label_zh) + " · " + esc(t.audience_zh) + " · " + cap(t.storage_quota_bytes) +
        " · 万物互联" + t.iot_device_quota + "台 · " + t.group_quota + "个群 · " + data +
        " · " + (t.configured ? "管理员设置（" + esc(t.configured_fields_zh) + "）" +
          " · " + t.configured_fields.map(function (f) {
            var dvv = t.default_values[f];
            var zh = f === "storage_quota_bytes" ? cap(dvv) :
              f === "iot_device_quota" ? dvv + "台" :
              f === "group_quota" ? dvv + "个" :
              f === "data_source_quota" ? (dvv === null ? "不限" : dvv + "个") :
              (dvv === null ? "未设置" : dvv + "分");
            return "默认" + esc(labelByField[f] || f) + zh;
          }).join("、") +
          (t.unconfigured_field_count > 0 ? " · 仍默认（" + esc(t.unconfigured_fields_zh) + "）" : " · 全部字段已改") :
          t.ever_changed_field_count > 0 ? "曾改（" + esc(t.ever_changed_fields_zh) + "）· 现为默认值" : "默认值") +
        (t.never_changed_field_count > 0 ? " · 从未改动（" + esc(t.never_changed_fields_zh) + "）" : " · 全部字段曾改") +
        (t.fixed_field_count > 0 ? " · 固定不可改（" + esc(t.fixed_fields_zh) + "）" : "") +
        "</span><span>" + priceZh + "</span></div>";
    }).join("");
    return '<div class="tier-config"><h3>四档数值可设置</h3>' + rows +
      '<div class="row"><span>数值可设置 · 管理员后台修改 · 不用重新发布版本 · 配置版本' +
      r.config_version + " · " + esc(r.config_source_zh) +
      " · 改动留痕" + r.audit_count + "条 · " +
      (r.audit_latest_at ? "最后修改" + esc(formatAuditTime(r.audit_latest_at)) +
        " · " + esc(r.audit_latest.summary_zh) : "暂无修改") + " · " +
      "已改" + r.configured_field_count + "项 · 仍默认" + r.unconfigured_field_count +
      "项 · 曾改" + r.ever_changed_field_count +
      "项 · 从未改" + r.never_changed_field_count + "项 · " +
      (r.configured_field_count > 0 ? "已改字段名单" + esc(r.configured_fields_zh) + " · " : "") +
      (r.configured_tier_count > 0 ? "已改档位" + esc(r.configured_tiers_zh) : "暂无档位改动") + " · " +
      (r.unconfigured_tier_count > 0 ? "仍为默认档位" + esc(r.unconfigured_tiers_zh) : "全部档位已改") + " · " +
      (r.configured_field_type_count > 0 ? "已改字段" + esc(r.configured_field_types_zh) :
        r.ever_changed_field_type_count > 0 ? "曾改字段" + esc(r.ever_changed_field_types_zh) + "（现已改回默认）" : "暂无字段改动") + " · " +
      (r.unconfigured_field_type_count > 0 ? "仍为默认字段" + esc(r.unconfigured_field_types_zh) : "全部字段已改") + " · " +
      (r.ever_changed_tier_count > 0 ? "曾改档位" + esc(r.ever_changed_tiers_zh) : "暂无档位曾改") + " · " +
      (r.never_changed_tier_count > 0 ? "从未改动档位" + esc(r.never_changed_tiers_zh) : "全部档位曾改") + " · " +
      (r.configured_field_type_count > 0 ? "已改字段档位" + r.editable_fields.filter(function (f) { return f.configured_tier_count > 0; }).map(function (f) { return esc(f.label_zh) + "（" + esc(f.configured_tiers_zh) + "）"; }).join("、") : "暂无字段已改档位") + " · " +
      (r.ever_changed_field_type_count > 0 ? "曾改字段档位" + r.editable_fields.filter(function (f) { return f.ever_changed_tier_count > 0; }).map(function (f) { return esc(f.label_zh) + "（" + esc(f.ever_changed_tiers_zh) + "）"; }).join("、") : "暂无字段曾改档位") + " · " +
      (r.never_changed_field_type_count > 0 ? "从未改动字段" + esc(r.never_changed_field_types_zh) : "全部字段曾改") +
      " · 固定不可改" + r.fixed_tier_field_count + "项（" +
      esc(r.fixed_tier_fields_zh) + "）· 可改" +
      r.editable_tier_field_count + "项" +
      "</span><span>" + (r.priced_paid_tier_count > 0 ?
        "月价已设定" + r.priced_paid_tier_count + "/3档（" +
        esc(r.priced_paid_tiers_zh) + "），仍未开售" : "价格待定") +
      "</span></div></div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "tier_config", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderTierConfig(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "四档数值配置暂不可用";
    }
  }
  var api = { validateTierConfig: validateTierConfig, renderTierConfig: renderTierConfig, mount: mount };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipTierConfig = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-tier-config");
      if (el) mount(el, document.getElementById("cockpit-membership-tier-config-msg"));
    });
  }
})();
