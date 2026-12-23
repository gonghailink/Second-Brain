// Cockpit data center client (我的数据中心渲染).
// Reads the mother-internal data_center face: packs bought,
// active/expired/revoked, expiry and data-source quota
// remaining, all derived backend-side from the entitlement
// truth + account ledger single sources. This client renders
// backend fields only; a malformed payload (non-null price,
// counts disagreeing with the pack list, unknown state) is
// refused whole — fail-closed, no fake packs. No polling.
(function () {
  "use strict";
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function isStr(v) { return typeof v === "string" && v.length > 0; }
  function validPack(p) {
    return p && isStr(p.pack) && isStr(p.state_zh) &&
      ["active", "expired", "revoked"].indexOf(p.state) >= 0 &&
      (p.expires_at === null || Number.isFinite(p.expires_at)) &&
      (p.days_remaining === null || Number.isInteger(p.days_remaining));
  }
  function validCenter(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false)
      return false;
    if (!isStr(r.current_tier_zh) || !isStr(r.summary_zh) ||
        !isStr(r.data_source_usage_zh)) return false;
    if (!Array.isArray(r.packs) || !r.packs.every(validPack)) return false;
    var active = r.packs.filter(function (p) { return p.state === "active"; }).length;
    var expired = r.packs.filter(function (p) { return p.state === "expired"; }).length;
    return r.active_pack_count === active && r.expired_pack_count === expired;
  }
  async function callDataCenter(fetchFn) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        column: "membership-switch", method: "data_center", args: [],
      }),
    });
    var data = await res.json();
    var result = data && data.result;
    if (!res.ok || !validCenter(result))
      throw new Error("bad_data_center_response");
    return result;
  }
  function renderDataCenter(r) {
    var rows = r.packs.length
      ? r.packs.map(function (p) {
          var expiry = p.expires_at
            ? " · 到期 " + new Date(p.expires_at).toISOString().slice(0, 10) +
              (p.days_remaining !== null ? "（剩" + p.days_remaining + "天）" : "")
            : "";
          return "<li>" + esc(p.pack) + "：" + esc(p.state_zh) + expiry + "</li>";
        }).join("")
      : "<li>尚未购买数据包</li>";
    return "<ul class=\"data-center\">" +
      "<li>当前档位：" + esc(r.current_tier_zh) + "</li>" +
      "<li>" + esc(r.summary_zh) + "</li>" +
      rows +
      "<li>" + esc(r.data_source_usage_zh) + "</li></ul>";
  }
  function mount(host, msg) {
    callDataCenter(window.fetch.bind(window)).then(function (r) {
      host.innerHTML = renderDataCenter(r);
    }).catch(function () {
      if (msg) msg.textContent = "数据中心数据异常，已拦截显示，请稍后重试";
    });
  }
  var api = { callDataCenter: callDataCenter, renderDataCenter: renderDataCenter };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipDataCenter = api;
    var host = document.getElementById("cockpit-membership-data-center");
    if (host) mount(host, document.getElementById("cockpit-membership-data-center-msg"));
  }
})();
