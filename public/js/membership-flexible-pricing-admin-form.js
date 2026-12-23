// Flexible-pricing admin form （灵活定价管理员表单面）.
//
// 掌舵人 2026-12-23 16:16 价格灵活设置 + 16:30 改数值不发版：
// the pricing admin backend (GET/POST + batch + version lock
// + D1 persistence) already landed, and the tier numeric form
// lets the admin edit capacity/devices — but no form ever let
// the admin set tier prices / term discounts / data-pack
// prices / region coefficients in the cockpit, so 灵活定价
// held only via raw API calls. This is that form, same road
// as the tier-config form: GET the admin face, render one
// input per pricing leg (fixed legs disabled with zh reason),
// collect only changed values, POST the batch atomically with
// expected_version so a stale form conflicts instead of
// silently overwriting. Package page / quote faces read the
// saved config on next load — 改后即读新价，不发版. Setting
// prices never opens payment: price=null, purchasable=false,
// sellable=0 until the reserved payment opening. Non-admins
// get 403 from the route and the form stays hidden.
(function () {
  "use strict";
  var ADMIN_PATH = "/cockpit/admin/api/membership/flexible-pricing";
  var TIERS = [
    ["free", "免费档月价（美分）", true, "免费档月价固定为零"],
    ["entry", "入门档月价（美分）", false, ""],
    ["medium", "中级档月价（美分）", false, ""],
    ["advanced", "高级档月价（美分）", false, ""],
  ];
  var TERMS = [
    ["monthly", "月付付月数", true, "月付付1用1固定"],
    ["quarterly", "三个月付付月数", false, ""],
    ["semiannual", "半年付付月数", false, ""],
    ["annual", "年付付月数", false, ""],
  ];
  var ADDONS = [
    ["virtual_shop", "虚拟世界店铺月价（美分）"],
    ["virtual_ads", "广告位月价（美分）"],
  ];
  var REGIONS = [
    ["developed", "发达国家系数"],
    ["upper_middle", "中等偏上收入系数"],
    ["lower_middle", "中等偏下收入系数"],
    ["low", "低收入系数"],
  ];

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function isHundredth(v) {
    return typeof v === "number" && isFinite(v) &&
      Math.abs(v * 100 - Math.round(v * 100)) < 1e-9;
  }
  function isPrice(v) {
    return v === null || (Number.isSafeInteger(v) && v > 0);
  }

  // Fail-closed face validation: a tampered / drifted payload
  // (price set, sellable flipped, fixed legs moved, legs
  // missing) refuses whole instead of rendering a form that
  // could save against the wrong shape.
  function validateAdminFace(r) {
    if (!r || typeof r !== "object" || r.ok !== true) return false;
    if (r.price !== null || r.purchasable !== false || r.sellable !== 0) return false;
    var c = r.config;
    if (!c || !Number.isInteger(c.version) || c.version < 0) return false;
    if (r.config_version !== c.version) return false;
    if (!c.tier_monthly_cents || c.tier_monthly_cents.free !== 0) return false;
    for (var i = 1; i < TIERS.length; i++) {
      if (!isPrice(c.tier_monthly_cents[TIERS[i][0]])) return false;
    }
    if (!c.term_months_paid || c.term_months_paid.monthly !== 1) return false;
    for (var j = 1; j < TERMS.length; j++) {
      var tv = c.term_months_paid[TERMS[j][0]];
      if (tv !== null && !(isHundredth(tv) && tv > 0)) return false;
    }
    if (!c.data_pack_monthly_cents || typeof c.data_pack_monthly_cents !== "object" ||
        Array.isArray(c.data_pack_monthly_cents)) return false;
    for (var k in c.data_pack_monthly_cents) {
      if (!isPrice(c.data_pack_monthly_cents[k])) return false;
    }
    // Merchant addon leg: legacy config without the map reads
    // both price-pending; present map must price-check exact.
    if (c.addon_monthly_cents !== undefined) {
      if (!c.addon_monthly_cents || typeof c.addon_monthly_cents !== "object" ||
          Array.isArray(c.addon_monthly_cents)) return false;
      for (var a = 0; a < ADDONS.length; a++) {
        if (!isPrice(c.addon_monthly_cents[ADDONS[a][0]])) return false;
      }
    }
    if (!c.region_coefficient) return false;
    for (var m = 0; m < REGIONS.length; m++) {
      var rv = c.region_coefficient[REGIONS[m][0]];
      if (!isHundredth(rv) || !(rv > 0) || rv > 2) return false;
    }
    return true;
  }

  // Leg list single source for render + collect: field key,
  // label, current value, fixed flag, value kind.
  function legs(r) {
    var c = r.config, out = [];
    TIERS.forEach(function (t) {
      out.push({ field: "tier:" + t[0], label: t[1], fixed: t[2],
        fixed_zh: t[3], kind: "cents", value: c.tier_monthly_cents[t[0]] });
    });
    TERMS.forEach(function (t) {
      out.push({ field: "term:" + t[0] + "_months_paid", label: t[1],
        fixed: t[2], fixed_zh: t[3], kind: "hundredth",
        value: c.term_months_paid[t[0]] });
    });
    Object.keys(c.data_pack_monthly_cents).sort().forEach(function (k) {
      out.push({ field: "pack:" + k, label: "数据包" + k + "月价（美分）",
        fixed: false, fixed_zh: "", kind: "cents",
        value: c.data_pack_monthly_cents[k] });
    });
    ADDONS.forEach(function (t) {
      out.push({ field: "addon:" + t[0], label: t[1], fixed: false,
        fixed_zh: "", kind: "cents",
        value: (c.addon_monthly_cents || {})[t[0]] ?? null });
    });
    REGIONS.forEach(function (t) {
      out.push({ field: "region:" + t[0], label: t[1], fixed: false,
        fixed_zh: "", kind: "coefficient", value: c.region_coefficient[t[0]] });
    });
    return out;
  }

  function currentValues(r) {
    var values = {};
    if (!validateAdminFace(r)) return values;
    legs(r).forEach(function (l) {
      values[l.field] = l.value === null ? "" : String(l.value);
    });
    return values;
  }

  function renderAdminForm(r) {
    if (!validateAdminFace(r)) return "";
    var html = '<form class="flexible-pricing-admin-form" data-config-version="' +
      r.config.version + '">';
    html += "<p>管理员设定档价/时效折扣/数据包价/店铺广告价/地区系数，保存即生效、套餐页读新价，改数值不发版；" +
      esc(r.summary_zh || "价格待定，未开售") + "</p>";
    legs(r).forEach(function (l) {
      html += '<label>' + esc(l.label) +
        ' <input type="number" min="0" step="' +
        (l.kind === "cents" ? "1" : "0.01") +
        '" inputmode="decimal" data-pricing-field="' + esc(l.field) +
        '" value="' + (l.value === null ? "" : l.value) + '"' +
        (l.fixed ? " disabled" : "") +
        (l.kind !== "coefficient" && !l.fixed ? ' placeholder="待定"' : "") +
        "></label>";
      if (l.fixed) html += "<span>" + esc(l.fixed_zh) + "</span>";
    });
    html += '<label>修改理由 <input type="text" data-pricing-reason maxlength="200" ' +
      'placeholder="必填，留痕审计"></label>' +
      '<button type="submit" data-pricing-save>保存价格</button></form>';
    return html;
  }

  // Collect only changed values from raw input strings.
  // Garbage / fractional cents / over-precise multipliers /
  // fixed-leg tamper refuses whole — never coerced, never
  // partially saved. Empty = 待定 (null) except coefficients,
  // which the core requires as concrete numbers.
  function collectChanges(r, values) {
    if (!validateAdminFace(r)) return { ok: false, reason: "face_invalid" };
    var changes = [], all = legs(r);
    for (var i = 0; i < all.length; i++) {
      var l = all[i];
      var raw = values ? values[l.field] : undefined;
      if (raw === undefined) return { ok: false, reason: "input_missing", field: l.field };
      var s = String(raw).trim(), value;
      if (s === "") {
        if (l.kind === "coefficient") return { ok: false, reason: "input_invalid", field: l.field };
        value = null;
      } else if (l.kind === "cents") {
        if (!/^\d+$/.test(s)) return { ok: false, reason: "input_invalid", field: l.field };
        value = Number(s);
        if (!Number.isSafeInteger(value)) {
          return { ok: false, reason: "input_invalid", field: l.field };
        }
      } else {
        if (!/^\d+(\.\d{1,2})?$/.test(s)) return { ok: false, reason: "input_invalid", field: l.field };
        value = Number(s);
        if (!isHundredth(value) || !(value > 0)) {
          return { ok: false, reason: "input_invalid", field: l.field };
        }
      }
      if (value === l.value) continue;
      if (l.fixed) return { ok: false, reason: "fixed_field", field: l.field };
      if (value !== null && !(value > 0)) {
        return { ok: false, reason: "input_invalid", field: l.field };
      }
      changes.push({ field: l.field, value: value });
    }
    return { ok: true, changes: changes };
  }

  /** @returns {Promise<any>} */
  async function saveAdminForm(r, values, reason, fetchFn) {
    if (!validateAdminFace(r)) return { ok: false, reason: "face_invalid" };
    if (typeof reason !== "string" || !reason.trim()) {
      return { ok: false, reason: "reason_required", reason_zh: "修改理由不能为空" };
    }
    var collected = collectChanges(r, values);
    if (!collected.ok) return collected;
    if (!collected.changes.length) {
      return { ok: false, reason: "no_changes", reason_zh: "价格未变化，未保存" };
    }
    var res = await (fetchFn || fetch)(ADMIN_PATH, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        changes: collected.changes,
        reason: reason.trim(),
        expected_version: r.config.version,
      }),
    });
    var j = await res.json().catch(function () { return null; });
    if (!res.ok || !j || j.ok !== true) {
      return {
        ok: false,
        reason: (j && j.reason) || "save_failed",
        reason_zh: (j && j.reason_zh) || "保存失败，未生效",
        config_version: j && j.config_version,
      };
    }
    if (!validateAdminFace(j)) return { ok: false, reason: "face_invalid" };
    return { ok: true, face: j };
  }

  async function mount(el, msgEl, fetchFn) {
    var doFetch = fetchFn || fetch;
    try {
      var res = await doFetch(ADMIN_PATH, { method: "GET" });
      if (res.status === 401 || res.status === 403) {
        el.innerHTML = "";
        if (msgEl) msgEl.textContent = "";
        return;
      }
      var face = await res.json();
      if (!res.ok || !validateAdminFace(face)) throw new Error("face_invalid");
      var render = function (f) {
        el.innerHTML = renderAdminForm(f);
        var form = el.querySelector ? el.querySelector("form") : null;
        if (!form || !form.addEventListener) return;
        form.addEventListener("submit", async function (ev) {
          ev.preventDefault();
          var values = {};
          el.querySelectorAll("[data-pricing-field]").forEach(function (input) {
            values[input.getAttribute("data-pricing-field")] = input.value;
          });
          var reasonEl = el.querySelector("[data-pricing-reason]");
          var out = await saveAdminForm(f, values, reasonEl ? reasonEl.value : "", doFetch)
            .catch(function () { return { ok: false, reason_zh: "保存失败，未生效" }; });
          if (out.ok) {
            render(out.face);
            if (msgEl) msgEl.textContent = out.face.summary_zh || "已保存，改数值不发版";
          } else if (msgEl) {
            msgEl.textContent = out.reason_zh || "保存失败，未生效";
            if (out.reason === "version_conflict") mount(el, msgEl, doFetch);
          }
        });
      };
      render(face);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      el.innerHTML = "";
      if (msgEl) msgEl.textContent = "灵活定价表单暂不可用";
    }
  }

  var api = {
    validateAdminFace: validateAdminFace,
    renderAdminForm: renderAdminForm,
    currentValues: currentValues,
    collectChanges: collectChanges,
    saveAdminForm: saveAdminForm,
    mount: mount,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipFlexiblePricingAdminForm = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-flexible-pricing-admin-form");
      if (el) mount(el, document.getElementById("cockpit-membership-flexible-pricing-admin-form-msg"));
    });
  }
})();
