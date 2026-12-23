// Vanity prestige client: renders generous prestige display with
// 价格待定. Bad payload (price not null / purchasable / not generous
// / capacity hidden / tier ladder not 4MB-1GB-10GB / groups not
// 0-1-10) throws fail-closed — never shown as a final price.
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
    if (!Array.isArray(r.tiers) || r.tiers.length !== 3)
      throw new Error("bad_vanity_prestige_response");
    var wantTier = ["basic", "medium", "advanced"];
    var wantCap = ["4 MB", "1 GB", "10 GB"];
    var wantGroups = [0, 1, 10];
    for (var i = 0; i < 3; i++) {
      var t = r.tiers[i];
      if (!t || t.tier !== wantTier[i] || t.capacity_label !== wantCap[i] || t.group_quota !== wantGroups[i])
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
      "<p>容量和群数大方显示, 高级 10 GB 土豪体面, 价格待定</p>" + rows + "</div>";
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
