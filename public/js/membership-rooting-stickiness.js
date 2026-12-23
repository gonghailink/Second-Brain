// Rooting-stickiness client: renders 落地生根粘性指标 with
// 价格待定. Bad payload (price not null / purchasable / content
// read / auto-raise / metric count or weights wrong) throws
// fail-closed — stickiness is aggregate metrics only, never
// content, and never triggers a price raise by itself.
(function () {
  "use strict";
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function validateRootingStickiness(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false)
      throw new Error("bad_rooting_response");
    if (r.metrics_aggregate_only !== true || r.content_read !== false)
      throw new Error("bad_rooting_response");
    if (r.auto_raise !== false || r.requires_approval !== true || r.rooted_threshold !== 70)
      throw new Error("bad_rooting_response");
    if (!Array.isArray(r.metrics) || r.metrics.length !== 6)
      throw new Error("bad_rooting_response");
    var want = ["tenure_days", "storage_ratio", "groups", "iot_devices", "data_sources", "active_days_30"];
    var sum = 0;
    for (var i = 0; i < want.length; i++) {
      if (!r.metrics[i] || r.metrics[i].key !== want[i] || typeof r.metrics[i].weight !== "number")
        throw new Error("bad_rooting_response");
      sum += r.metrics[i].weight;
    }
    if (sum !== 100) throw new Error("bad_rooting_response");
    return r;
  }
  function renderRootingStickiness(r) {
    validateRootingStickiness(r);
    var rows = r.metrics.map(function (m) {
      return '<div class="row"><span>' + esc(m.label_zh) +
        '</span><span>权重 ' + esc(m.weight) + "</span></div>";
    }).join("");
    return '<div class="rooting-stickiness"><h3>落地生根 · 粘性指标</h3>' +
      "<p>容量随便用、群显示大方先生根; 粘性只看聚合指标不看内容, 生根后才谈升价且须批准, 价格待定</p>" + rows + "</div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "rooting_stickiness", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderRootingStickiness(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "落地生根暂不可用";
    }
  }
  var api = { validateRootingStickiness: validateRootingStickiness, renderRootingStickiness: renderRootingStickiness , mount: mount};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipRootingStickiness = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-rooting-stickiness");
      if (el) mount(el, document.getElementById("cockpit-membership-rooting-stickiness-msg"));
    });
  }
})();
