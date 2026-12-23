// Expiry renewal reminder client (套餐时效到期续费提醒):
// validity periods + days remaining + reminder stages.
// Bad payload (price not null / purchasable / auto-charge /
// reminder drift / CTA enabled) throws fail-closed.
(function () {
  "use strict";
  var REMINDERS = [30, 7, 3, 1, 0];
  var PERIODS = [
    { key: "monthly", valid_days: 30, months_paid: 1, months_used: 1 },
    { key: "quarterly", valid_days: 90, months_paid: null, months_used: 3 },
    { key: "semiannual", valid_days: 182, months_paid: null, months_used: 6 },
    { key: "annual", valid_days: 365, months_paid: 10, months_used: 12 },
    { key: "trial", valid_days: 7, months_paid: 0, months_used: 0 },
  ];
  var STATUSES = ["no_expiry", "expiry_not_connected", "active", "remind_30",
    "remind_7", "remind_3", "remind_1", "expires_today", "expired"];
  function bad() { throw new Error("bad_expiry_renewal_response"); }
  function validateExpiryRenewal(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) bad();
    if (r.auto_charge !== false || r.reminder_channel !== "in_app") bad();
    if (STATUSES.indexOf(r.status) < 0) bad();
    if (!Array.isArray(r.reminder_days_before) ||
        r.reminder_days_before.length !== REMINDERS.length ||
        r.reminder_days_before.some(function (d, i) { return d !== REMINDERS[i]; })) bad();
    if (!Array.isArray(r.periods) || r.periods.length !== 5) bad();
    r.periods.forEach(function (p, i) {
      var e = PERIODS[i];
      if (!p || p.key !== e.key || p.valid_days !== e.valid_days ||
          p.months_paid !== e.months_paid || p.months_used !== e.months_used ||
          p.price !== null || p.purchasable !== false) bad();
    });
    if (!r.on_expire || r.on_expire.downgrade_to !== "ordinary" ||
        r.on_expire.readonly_export !== true || r.on_expire.data_deleted !== false) bad();
    if (!r.renew_cta || r.renew_cta.disabled !== true) bad();
    if (r.days_remaining !== null &&
        (typeof r.days_remaining !== "number" || r.days_remaining < 0)) bad();
    return r;
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function statusZh(r) {
    if (r.status === "no_expiry") return "当前套餐无时效限制";
    if (r.status === "expiry_not_connected") return "到期时间待接线";
    if (r.status === "expired") return "已到期 · 降为普通只读导出，数据不删";
    if (r.status === "expires_today") return "今天到期";
    return "还剩 " + r.days_remaining + " 天到期";
  }
  function renderExpiryRenewal(r) {
    validateExpiryRenewal(r);
    var periods = r.periods.map(function (p) {
      var note = p.key === "annual" ? "年付付10用12" :
        p.key === "trial" ? "试用7天" :
        p.key === "quarterly" ? "三个月付折扣待定" :
        p.key === "semiannual" ? "半年付折扣待定" : "月付30天";
      return '<div class="row"><span>' + esc(p.label_zh) + " · " + note +
        "</span><span>价格待定</span></div>";
    }).join("");
    return '<div class="expiry-renewal"><h3>套餐时效 · 到期续费提醒</h3>' +
      "<div>" + esc(statusZh(r)) + "</div>" +
      "<div>到期前 30/7/3/1/0 天站内提醒 · 不自动扣费</div>" +
      periods +
      "<button disabled>" + esc(r.renew_cta.label_zh) + "</button></div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "expiry_renewal", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderExpiryRenewal(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "时效提醒暂不可用";
    }
  }
  var api = { validateExpiryRenewal: validateExpiryRenewal, renderExpiryRenewal: renderExpiryRenewal, mount: mount };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipExpiryRenewal = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-expiry-renewal");
      if (el) mount(el, document.getElementById("cockpit-membership-expiry-renewal-msg"));
    });
  }
})();
