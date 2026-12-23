// Cockpit account record client (我的账号记录渲染).
// Reads the mother-internal account_record face through the
// cockpit UI call line (session cookie, same origin); the
// backend session-scopes it to the member's own ledger and
// derives current tier / expiry / payment history /
// paid-awaiting-grant from the same ledger single source —
// this client renders backend fields only, never recomputes
// tier or expiry itself. A malformed payload (non-null price,
// missing summary fields, awaiting count disagreeing with its
// refs) is refused whole — fail-closed, no fake record.
// No polling, no keys.
(function () {
  "use strict";
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function isStr(v) { return typeof v === "string" && v.length > 0; }
  function validRecord(r) {
    if (!r || r.ok !== true || r.price !== null) return false;
    if (!isStr(r.current_tier_zh)) return false;
    var s = r.summary;
    if (!s || typeof s !== "object") return false;
    if (!isStr(s.tier)) return false;
    if (!(s.expires_at === null || isStr(s.expires_at))) return false;
    if (!isStr(s.payment_history_zh)) return false;
    if (!Number.isInteger(s.paid_awaiting_grant_count) ||
        s.paid_awaiting_grant_count < 0) return false;
    if (!Array.isArray(s.paid_awaiting_grant_refs) ||
        s.paid_awaiting_grant_refs.length !== s.paid_awaiting_grant_count ||
        !s.paid_awaiting_grant_refs.every(isStr)) return false;
    if (!s.paid_term || !isStr(s.paid_term.summary_zh)) return false;
    return true;
  }
  async function callAccountRecord(fetchFn) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        column: "membership-switch", method: "account_record", args: [],
      }),
    });
    var data = await res.json();
    var result = data && data.result;
    if (!res.ok || !validRecord(result))
      throw new Error("bad_account_record_response");
    return result;
  }
  function renderAccountRecord(r) {
    var s = r.summary;
    var awaiting = s.paid_awaiting_grant_count > 0
      ? "已付待授予" + s.paid_awaiting_grant_count + "笔（" +
        s.paid_awaiting_grant_refs.map(esc).join("、") + "）"
      : "无已付待授予";
    return "<ul class=\"account-record\">" +
      "<li>当前档位：" + esc(r.current_tier_zh) + "</li>" +
      "<li>" + esc(s.paid_term.summary_zh) +
      (s.expires_at ? " · 到期 " + esc(s.expires_at.slice(0, 10)) : "") +
      "</li>" +
      "<li>付款历史：" + esc(s.payment_history_zh) + "</li>" +
      "<li>" + awaiting + "</li></ul>";
  }
  function mount(host, msg) {
    callAccountRecord(window.fetch.bind(window)).then(function (r) {
      host.innerHTML = renderAccountRecord(r);
    }).catch(function () {
      if (msg) msg.textContent = "账号记录数据异常，已拦截显示，请稍后重试";
    });
  }
  var api = { callAccountRecord: callAccountRecord, renderAccountRecord: renderAccountRecord };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipAccountRecord = api;
    var host = document.getElementById("cockpit-membership-account-record");
    if (host) mount(host, document.getElementById("cockpit-membership-account-record-msg"));
  }
})();
