// Group-quota client: group counts are admin-settable tier
// config (数值不写死, defaults basic 0 / medium 1 / advanced
// 10 shown generously). Validate shape + superset monotonicity
// + derived labels only, never pin the numbers; bad payload
// (price not null / purchasable / broken ladder / label lie /
// remaining mismatch) throws fail-closed.
(function () {
  "use strict";
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  var ORDER = ["basic", "medium", "advanced"];
  var NAME_ZH = { basic: "普通", medium: "中等", advanced: "高级" };
  function bad() { throw new Error("bad_group_quota_response"); }
  function validateGroupQuota(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) bad();
    if (!Array.isArray(r.tiers) || r.tiers.length !== 3) bad();
    var current = null;
    for (var i = 0; i < r.tiers.length; i++) {
      var t = r.tiers[i];
      if (!t || t.tier !== ORDER[i] ||
          !Number.isSafeInteger(t.group_quota) || t.group_quota < 0 ||
          (i > 0 && t.group_quota < r.tiers[i - 1].group_quota) ||
          t.label_zh !== (t.tier === "basic" ? "普通 · 单聊" : NAME_ZH[t.tier] + " · " + t.group_quota + "个群") ||
          t.price !== null || t.purchasable !== false) bad();
      if (t.tier === r.current_tier) current = t;
    }
    if (!current || r.quota !== current.group_quota) bad();
    if (!Number.isSafeInteger(r.groups_used) || r.groups_used < 0 ||
        !Number.isSafeInteger(r.remaining) || r.remaining < 0 ||
        r.remaining !== Math.max(0, r.quota - r.groups_used) ||
        r.can_create !== (r.remaining > 0) ||
        (r.can_create ? r.reason !== undefined
          : r.reason !== (r.quota === 0 ? "group_quota_none" : "group_quota_full"))) bad();
    return r;
  }
  function renderGroupQuota(r) {
    validateGroupQuota(r);
    function row(label, state) {
      return '<div class="row"><span>' + esc(label) + '</span><span>' + esc(state) + "</span></div>";
    }
    var q = {};
    r.tiers.forEach(function (t) { q[t.tier] = t.group_quota; });
    return '<div class="group-quota"><h3>群数量</h3>' +
      row("普通", q.basic === 0 ? "单聊" : q.basic + "个群") +
      row("中等 " + q.medium + "个群", r.current_tier === "medium" ? "当前档" : "付费开通") +
      row("高级 " + q.advanced + "个群", r.current_tier === "advanced" ? "当前档 · 随便建" : "付费开通") +
      row("还可建", r.remaining + " 个 · 价格待定") +
      "</div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "group_quota", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderGroupQuota(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "群数量暂不可用";
    }
  }
  var api = { validateGroupQuota: validateGroupQuota, renderGroupQuota: renderGroupQuota , mount: mount};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipGroupQuota = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-group-quota");
      if (el) mount(el, document.getElementById("cockpit-membership-group-quota-msg"));
    });
  }
})();
