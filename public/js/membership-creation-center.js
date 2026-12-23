// Cockpit creation center client (我的创作中心渲染).
// Reads the mother-internal creation_center face: work-order
// outcomes, channels, documents/pages/images the user's AI
// made, derived backend-side from the existing ledgers.
// Renders backend fields only; a malformed payload (non-null
// price, counts disagreeing with the item list, unknown kind)
// is refused whole — fail-closed, no fake creations.
(function () {
  "use strict";
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function isStr(v) { return typeof v === "string" && v.length > 0; }
  var KINDS = ["work_order", "channel", "document", "page", "image"];
  function validItem(i) {
    return i && KINDS.indexOf(i.kind) >= 0 && isStr(i.kind_zh) &&
      isStr(i.id) && isStr(i.title) &&
      (i.state_zh === null || isStr(i.state_zh)) &&
      Number.isFinite(i.created_at);
  }
  function validCenter(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false)
      return false;
    if (!isStr(r.current_tier_zh) || !isStr(r.summary_zh)) return false;
    if (!Array.isArray(r.items) || !r.items.every(validItem)) return false;
    if (!Number.isInteger(r.total_count) || r.total_count < r.items.length)
      return false;
    if (!r.counts || typeof r.counts !== "object") return false;
    var sum = 0;
    for (var k = 0; k < KINDS.length; k++) {
      if (!Number.isInteger(r.counts[KINDS[k]]) || r.counts[KINDS[k]] < 0)
        return false;
      sum += r.counts[KINDS[k]];
    }
    if (sum !== r.total_count) return false;
    return r.truncated === (r.items.length < r.total_count);
  }
  async function callCreationCenter(fetchFn) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        column: "membership-switch", method: "creation_center", args: [],
      }),
    });
    var data = await res.json();
    var result = data && data.result;
    if (!res.ok || !validCenter(result))
      throw new Error("bad_creation_center_response");
    return result;
  }
  function renderCreationCenter(r) {
    var rows = r.items.length
      ? r.items.map(function (i) {
          return "<li>" + esc(i.kind_zh) + "：" + esc(i.title) +
            (i.state_zh ? "（" + esc(i.state_zh) + "）" : "") +
            " · " + new Date(i.created_at).toISOString().slice(0, 10) + "</li>";
        }).join("")
      : "<li>还没有创作，让你的AI做第一件吧</li>";
    return "<ul class=\"creation-center\">" +
      "<li>创作中心 · 当前档位：" + esc(r.current_tier_zh) + "</li>" +
      "<li>" + esc(r.summary_zh) + "</li>" + rows + "</ul>";
  }
  function mount(host, msg) {
    callCreationCenter(window.fetch.bind(window)).then(function (r) {
      host.innerHTML = renderCreationCenter(r);
    }).catch(function () {
      if (msg) msg.textContent = "创作中心数据异常，已拦截显示，请稍后重试";
    });
  }
  var api = { callCreationCenter: callCreationCenter, renderCreationCenter: renderCreationCenter };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipCreationCenter = api;
    var host = document.getElementById("cockpit-membership-creation-center");
    if (host) mount(host, document.getElementById("cockpit-membership-creation-center-msg"));
  }
})();
