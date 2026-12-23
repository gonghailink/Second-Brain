// Group-quota client: basic 0 groups (single chat), medium
// 1 group, advanced 10 groups shown generously. Bad payload
// (price not null / purchasable / quota ladder not 0-1-10 /
// remaining mismatch) throws fail-closed.
(function () {
  "use strict";
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  var LADDER = { basic: 0, medium: 1, advanced: 10 };
  function validateGroupQuota(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false)
      throw new Error("bad_group_quota_response");
    if (!Array.isArray(r.tiers) || r.tiers.length !== 3)
      throw new Error("bad_group_quota_response");
    for (var i = 0; i < r.tiers.length; i++) {
      var t = r.tiers[i];
      if (!t || LADDER[t.tier] !== t.group_quota || t.price !== null || t.purchasable !== false)
        throw new Error("bad_group_quota_response");
    }
    if (LADDER[r.current_tier] !== r.quota) throw new Error("bad_group_quota_response");
    if (typeof r.groups_used !== "number" || typeof r.remaining !== "number" ||
        r.remaining !== Math.max(0, r.quota - r.groups_used) ||
        r.can_create !== (r.remaining > 0))
      throw new Error("bad_group_quota_response");
    return r;
  }
  function renderGroupQuota(r) {
    validateGroupQuota(r);
    function row(label, state) {
      return '<div class="row"><span>' + esc(label) + '</span><span>' + esc(state) + "</span></div>";
    }
    return '<div class="group-quota"><h3>群数量</h3>' +
      row("普通", "单聊") +
      row("中等 1个群", r.current_tier === "medium" ? "当前档" : "付费开通") +
      row("高级 10个群", r.current_tier === "advanced" ? "当前档 · 随便建" : "付费开通") +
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
