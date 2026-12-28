// Price-adjustment client: renders competitive adjustable pricing
// with 价格待定. Bad payload (price not null / purchasable / not
// adjustable / auto-raise / raise without rooted / phase count
// wrong) throws fail-closed — never shown as a final price.
(function () {
  "use strict";
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function validatePriceAdjustment(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false || r.sellable !== 0)
      throw new Error("bad_price_adjustment_response");
    if (r.adjustable !== true || r.hardcoded_price !== false)
      throw new Error("bad_price_adjustment_response");
    if (r.auto_raise !== false || r.raise_requires_rooted !== true || r.requires_approval !== true)
      throw new Error("bad_price_adjustment_response");
    if (!Array.isArray(r.phases) || r.phases.length !== 3)
      throw new Error("bad_price_adjustment_response");
    var want = ["launch_competitive", "rooted", "raise"];
    for (var i = 0; i < want.length; i++)
      if (!r.phases[i] || r.phases[i].phase !== want[i])
        throw new Error("bad_price_adjustment_response");
    return r;
  }
  function renderPriceAdjustment(r) {
    validatePriceAdjustment(r);
    var rows = r.phases.map(function (p) {
      return '<div class="row"><span>' + esc(p.label_zh) + " · " + esc(p.note_zh) +
        '</span><span>价格待定</span></div>';
    }).join("");
    return '<div class="price-adjustment"><h3>价格竞争力 · 可调升价</h3>' +
      "<p>开局参考大厂价格定竞争力价, 价格可调不写死; 用户落地生根后才升价, 最终价格待定</p>" + rows + "</div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "price_adjustment", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderPriceAdjustment(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "价格竞争力 · 可调升价暂不可用";
    }
  }
  var api = { validatePriceAdjustment: validatePriceAdjustment, renderPriceAdjustment: renderPriceAdjustment , mount: mount};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipPriceAdjustment = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-price-adjustment");
      if (el) mount(el, document.getElementById("cockpit-membership-price-adjustment-msg"));
    });
  }
})();
