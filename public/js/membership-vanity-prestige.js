// Vanity prestige client: renders generous prestige display with
// 价格待定. Capacity/group numbers are admin-settable config
// (数值不写死): validate shape, superset monotonicity and the
// exact capacity label derived from capacity_bytes only, never
// pin the numbers. Bad payload throws fail-closed.
(function () {
  "use strict";
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function validateVanityPrestige(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false)
      throw new Error("bad_vanity_prestige_response");
    if (r.display_generous !== true || r.capacity_visible !== true || r.prestige_display !== true)
      throw new Error("bad_vanity_prestige_response");
    // Config source/version pinned like group_quota: retuned
    // numbers must name their source, defaults are version 0.
    if ((r.config_source !== "stored" && r.config_source !== "default") ||
        !Number.isSafeInteger(r.config_version) || r.config_version < 0 ||
        (r.config_source === "default" && r.config_version !== 0) ||
        (r.config_source === "stored" && r.config_version < 1))
      throw new Error("bad_vanity_prestige_response");
    if (!Array.isArray(r.tiers) || r.tiers.length !== 3)
      throw new Error("bad_vanity_prestige_response");
    var wantTier = ["basic", "medium", "advanced"];
    function capacityLabel(bytes) {
      var gb = 1024 * 1024 * 1024, mb = 1024 * 1024;
      if (bytes >= gb && (bytes * 10) % gb === 0) {
        var v = bytes / gb;
        return (Number.isInteger(v) ? v : v.toFixed(1)) + " GB";
      }
      if (bytes >= mb && bytes % mb === 0) return bytes / mb + " MB";
      return bytes + " 字节";
    }
    for (var i = 0; i < 3; i++) {
      var t = r.tiers[i];
      if (!t || t.tier !== wantTier[i] ||
          !Number.isSafeInteger(t.capacity_bytes) || t.capacity_bytes <= 0 ||
          t.capacity_label !== capacityLabel(t.capacity_bytes) ||
          !Number.isSafeInteger(t.group_quota) || t.group_quota < 0 ||
          (i > 0 && (t.capacity_bytes < r.tiers[i - 1].capacity_bytes ||
                     t.group_quota < r.tiers[i - 1].group_quota)))
        throw new Error("bad_vanity_prestige_response");
      if (t.price !== null || t.purchasable !== false)
        throw new Error("bad_vanity_prestige_response");
    }
    if (wantTier.indexOf(r.current_tier) < 0)
      throw new Error("bad_vanity_prestige_response");
    return r;
  }
  function renderVanityPrestige(r) {
    validateVanityPrestige(r);
    var rows = r.tiers.map(function (t) {
      var cur = t.tier === r.current_tier ? " · 当前" : "";
      return '<div class="row"><span>' + esc(t.label_zh) + " · " + esc(t.prestige_label_zh) +
        " · " + esc(t.capacity_label) + " · " + t.group_quota + " 个群 · " + esc(t.badge_zh) + cur +
        '</span><span>价格待定</span></div>';
    }).join("");
    return '<div class="vanity-prestige"><h3>大方体面 · 虚荣心显示</h3>' +
      "<p>容量和群数大方显示, 高级 " + esc(r.tiers[2].capacity_label) + " 土豪体面, 价格待定</p>" + rows + "</div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "vanity_prestige", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderVanityPrestige(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "大方体面 · 虚荣心显示暂不可用";
    }
  }
  var api = { validateVanityPrestige: validateVanityPrestige, renderVanityPrestige: renderVanityPrestige , mount: mount};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipVanityPrestige = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-vanity-prestige");
      if (el) mount(el, document.getElementById("cockpit-membership-vanity-prestige-msg"));
    });
  }
})();
