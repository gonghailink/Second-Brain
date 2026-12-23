// Tier numeric config admin form （数值配置管理员表单面）.
//
// 掌舵人 2026-12-23 16:29 所有档次的数值都不要写死 /
// 16:30 改数值不发版： the admin backend route + version
// lock + D1 persistence already landed, and the cockpit
// tier-config face is read-only display — but no form ever
// let the admin actually edit capacity / devices / groups /
// data sources / monthly price in the cockpit. This is that
// form: GET the admin face, render one input per tier field
// (labels + fixed rules from the server, never hardcoded
// here), collect only changed values, POST the batch with
// expected_version so a stale form conflicts instead of
// silently overwriting. Package page reads the saved config
// on its next load — 改后即读新值，不发版. Setting values
// never opens payment: price=null, sellable=0. Non-admins
// get 403 from the route and the form stays hidden.
(function () {
  "use strict";
  var ADMIN_PATH = "/cockpit/admin/api/membership/tier-config";
  var TIERS = ["free", "entry", "medium", "advanced"];
  var FIELDS = [
    "storage_quota_bytes", "iot_device_quota", "group_quota",
    "data_source_quota", "monthly_cents",
  ];
  // Only these may be cleared to null (未定 / 不限）; the rest
  // are concrete counts/bytes the core requires as numbers.
  var NULLABLE = { monthly_cents: true, data_source_quota: true };

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  // Fail-closed face validation: a tampered / drifted payload
  // (price set, sellable flipped, tiers/fields missing or
  // reordered) refuses whole instead of rendering a form
  // that could save against the wrong shape.
  function validateAdminFace(r) {
    if (!r || typeof r !== "object" || r.ok !== true) return false;
    if (r.price !== null || r.purchasable !== false || r.sellable !== 0) return false;
    if (!r.config || !Number.isInteger(r.config.version) || r.config.version < 0) return false;
    if (!Array.isArray(r.admin_fields) || r.admin_fields.length !== TIERS.length) return false;
    for (var i = 0; i < TIERS.length; i++) {
      var t = r.admin_fields[i];
      if (!t || t.tier !== TIERS[i] || typeof t.label_zh !== "string" || !t.label_zh) return false;
      if (!Array.isArray(t.fields) || t.fields.length !== FIELDS.length) return false;
      for (var j = 0; j < FIELDS.length; j++) {
        var f = t.fields[j];
        if (!f || f.field !== FIELDS[j] || typeof f.label_zh !== "string" || !f.label_zh) return false;
        if (f.value !== null && (!Number.isInteger(f.value) || f.value < 0)) return false;
        if (f.value === null && !NULLABLE[f.field]) return false;
        if (typeof f.editable !== "boolean") return false;
        if (!f.editable && (typeof f.fixed_zh !== "string" || !f.fixed_zh)) return false;
        // Cross-check the form values against the config truth.
        var cfg = r.config.tiers && r.config.tiers[t.tier];
        if (!cfg || cfg[f.field] !== f.value) return false;
      }
    }
    return true;
  }

  function renderAdminForm(r) {
    if (!validateAdminFace(r)) return "";
    var html = '<form class="tier-config-admin-form" data-config-version="' +
      r.config.version + '">';
    html += "<p>管理员改四档数值（容量/设备/群/数据源/月价），保存即生效、套餐页读新值，改数值不发版；" +
      esc(r.summary_zh || "价格未定不开售") + "</p>";
    r.admin_fields.forEach(function (t) {
      html += "<fieldset><legend>" + esc(t.label_zh) + "</legend>";
      t.fields.forEach(function (f) {
        var key = t.tier + ":" + f.field;
        html += '<label>' + esc(f.label_zh) +
          ' <input type="number" min="0" step="1" inputmode="numeric" data-tier-field="' +
          key + '" value="' + (f.value === null ? "" : f.value) + '"' +
          (f.editable ? "" : " disabled") +
          (NULLABLE[f.field] && f.editable
            ? ' placeholder="' + (f.field === "monthly_cents" ? "未定" : "不限") + '"'
            : "") +
          "></label>";
        if (!f.editable) html += "<span>" + esc(f.fixed_zh) + "</span>";
        else if (f.configured) html += "<span>已改（默认" +
          (f.default_value === null ? "未定" : f.default_value) + "）</span>";
      });
      html += "</fieldset>";
    });
    html += '<label>修改理由 <input type="text" data-tier-reason maxlength="200" ' +
      'placeholder="必填，留痕审计"></label>' +
      '<button type="submit" data-tier-save>保存数值</button></form>';
    return html;
  }

  // Collect only changed values from raw input strings.
  // Garbage / negative / fractional / fixed-field tamper
  // refuses whole — never coerced, never partially saved.
  function collectChanges(r, values) {
    if (!validateAdminFace(r)) return { ok: false, reason: "face_invalid" };
    var changes = [];
    for (var i = 0; i < r.admin_fields.length; i++) {
      var t = r.admin_fields[i];
      for (var j = 0; j < t.fields.length; j++) {
        var f = t.fields[j];
        var key = t.tier + ":" + f.field;
        var raw = values ? values[key] : undefined;
        if (raw === undefined) return { ok: false, reason: "input_missing", field: key };
        var s = String(raw).trim();
        var value;
        if (s === "") {
          if (!NULLABLE[f.field]) return { ok: false, reason: "input_invalid", field: key };
          value = null;
        } else {
          if (!/^\d+$/.test(s)) return { ok: false, reason: "input_invalid", field: key };
          value = Number(s);
          if (!Number.isSafeInteger(value)) return { ok: false, reason: "input_invalid", field: key };
        }
        if (value === f.value) continue;
        if (!f.editable) return { ok: false, reason: "fixed_field", field: key };
        changes.push({ field: key, value: value });
      }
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
      return { ok: false, reason: "no_changes", reason_zh: "数值未变化，未保存" };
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
        reason_zh: (j && (j.refused_summary_zh || j.reason_zh)) || "保存失败，未生效",
        config_version: j && j.config_version,
      };
    }
    if (!validateAdminFace(j)) return { ok: false, reason: "face_invalid" };
    return { ok: true, face: j, applied: j.applied || null };
  }

  async function mount(el, msgEl, fetchFn) {
    var doFetch = fetchFn || fetch;
    try {
      var res = await doFetch(ADMIN_PATH, { method: "GET" });
      // Non-admin / anonymous: form simply does not exist.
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
          el.querySelectorAll("[data-tier-field]").forEach(function (input) {
            values[input.getAttribute("data-tier-field")] = input.value;
          });
          var reasonEl = el.querySelector("[data-tier-reason]");
          var out = await saveAdminForm(f, values, reasonEl ? reasonEl.value : "", doFetch)
            .catch(function () { return { ok: false, reason_zh: "保存失败，未生效" }; });
          if (out.ok) {
            render(out.face);
            if (msgEl) msgEl.textContent =
              (out.applied && out.applied.summary_zh) || "已保存，改数值不发版";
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
      if (msgEl) msgEl.textContent = "数值配置表单暂不可用";
    }
  }

  var api = {
    validateAdminFace: validateAdminFace,
    renderAdminForm: renderAdminForm,
    collectChanges: collectChanges,
    saveAdminForm: saveAdminForm,
    mount: mount,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipTierConfigAdminForm = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-tier-config-admin-form");
      if (el) mount(el, document.getElementById("cockpit-membership-tier-config-admin-form-msg"));
    });
  }
})();
