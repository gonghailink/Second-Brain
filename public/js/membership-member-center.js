// Cockpit member center client (我的会员中心渲染).
// Reads the mother-internal member_center face: current tier,
// switch on/off list and the upgrade entry, all derived
// backend-side from the account ledger + entitlement truth.
// Renders backend fields only; malformed payload (non-null
// price, counts disagreeing with the switch list, upgrade
// claiming purchasable) is refused whole — fail-closed.
// No polling.
(function () {
  "use strict";
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function isStr(v) { return typeof v === "string" && v.length > 0; }
  function validSwitch(s) {
    return s && isStr(s.feature) && isStr(s.state_zh) &&
      typeof s.on === "boolean" &&
      (s.tier === "basic" || s.tier === "advanced");
  }
  function validCenter(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false)
      return false;
    if (!isStr(r.current_tier_zh) || !isStr(r.summary_zh)) return false;
    if (!Array.isArray(r.switches) || !r.switches.every(validSwitch))
      return false;
    var on = r.switches.filter(function (s) { return s.on; }).length;
    if (r.switch_on_count !== on ||
        r.switch_off_count !== r.switches.length - on) return false;
    var u = r.upgrade;
    if (!u || typeof u.available !== "boolean" || u.price !== null ||
        u.purchasable !== false) return false;
    if (u.available && (!isStr(u.next_tier_zh) || !isStr(u.sku))) return false;
    return true;
  }
  async function callMemberCenter(fetchFn) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        column: "membership-switch", method: "member_center", args: [],
      }),
    });
    var data = await res.json();
    var result = data && data.result;
    if (!res.ok || !validCenter(result))
      throw new Error("bad_member_center_response");
    return result;
  }
  function renderMemberCenter(r) {
    var rows = r.switches.length
      ? r.switches.map(function (s) {
          return "<li>" + esc(s.feature) + "：" + esc(s.state_zh) + "</li>";
        }).join("")
      : "<li>暂无开关记录</li>";
    var upgrade = r.upgrade.available
      ? "<li>升级入口：升级到" + esc(r.upgrade.next_tier_zh) +
        "（价格待定，暂未开放购买）</li>"
      : "";
    return "<ul class=\"member-center\">" +
      "<li>当前档位：" + esc(r.current_tier_zh) + "</li>" +
      "<li>" + esc(r.summary_zh) + "</li>" +
      rows + upgrade + "</ul>";
  }
  function mount(host, msg) {
    callMemberCenter(window.fetch.bind(window)).then(function (r) {
      host.innerHTML = renderMemberCenter(r);
    }).catch(function () {
      if (msg) msg.textContent = "会员中心数据异常，已拦截显示，请稍后重试";
    });
  }
  var api = { callMemberCenter: callMemberCenter, renderMemberCenter: renderMemberCenter };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipMemberCenter = api;
    var host = document.getElementById("cockpit-membership-member-center");
    if (host) mount(host, document.getElementById("cockpit-membership-member-center-msg"));
  }
})();
