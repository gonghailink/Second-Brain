// Cockpit membership active account cancellation client (主动注销前端面).
// User may actively cancel their account (掌舵人 2026-12-23 12:00):
// freeing the free-tier space for new registrations. Lifecycle per
// LIUDI073: retention 30 days recoverable, then eligible for
// deletion with audit — never immediate. Plan-only skeleton: the
// backend deletion_lifecycle face deletes nothing; a payload
// claiming data_deleted / real deletion / immediate delete, a
// non-null price, or an inconsistent state is refused whole
// (fail-closed, no fake cancellation). The cancel call only fires
// after explicit user confirmation in the UI. No polling, no keys.
(function () {
  "use strict";
  var DAY_MS = 86400000;

  // Chinese purification: internal codes (bad_*/ALL_CAPS/fail-closed)
  // and English network errors never reach the user; backend Chinese
  // reasons pass through stripped of any code prefix.
  function zhText(m, fallback) {
    var s = String(m == null ? "" : m)
      .replace(/\bbad_[a-z0-9_]+\b/g, " ")
      .replace(/\b[A-Z][A-Z0-9_]{2,}\b/g, " ")
      .replace(/fail-closed/gi, " ")
      .replace(/\s+/g, " ")
      .replace(/^[\s:\uFF1A,\uFF0C;\uFF1B-]+|[\s:\uFF1A,\uFF0C;\uFF1B-]+$/g, "")
      .trim();
    if (/[\u4e00-\u9fff]/.test(s)) return s.slice(0, 120);
    return fallback;
  }
  function zhError(e) {
    var m = e && e.message ? String(e.message) : "";
    if (/^(bad_|invalid_)/.test(m))
      return "数据异常，已拦截显示，请稍后重试";
    return zhText(m, "网络或服务异常，请稍后重试");
  }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function fmtDate(ts) {
    var d = new Date(ts);
    if (isNaN(d.getTime())) return "未知";
    return d.getFullYear() + "-" +
      String(d.getMonth() + 1).padStart(2, "0") + "-" +
      String(d.getDate()).padStart(2, "0");
  }
  function validateCancel(r) {
    var bad = function () { throw new Error("bad_account_cancel_response"); };
    if (!r || r.ok !== true || r.trigger !== "user_delete_account") bad();
    if (r.price !== null) bad();
    if (r.data_deleted !== false || r.real_deletion_performed !== false) bad();
    if (r.immediate_delete !== false || r.audit_required !== true) bad();
    if (r.readonly !== true || r.export_available !== true) bad();
    if (r.retention_days !== 30) bad();
    if (!(r.requested_at > 0) || r.delete_after !== r.requested_at + 30 * DAY_MS) bad();
    if (r.state === "retention_recoverable") {
      if (r.recoverable !== true) bad();
    } else if (r.state === "eligible_for_deletion") {
      if (r.recoverable !== false) bad();
    } else bad();
    return r;
  }
  async function callCancel(fetchFn) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        column: "membership-switch",
        method: "deletion_lifecycle",
        args: ["user_delete_account"],
      }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    return validateCancel(j.result);
  }
  function renderCancel(r) {
    var state = r.state === "retention_recoverable"
      ? '<span class="badge lock">注销保留期 · 可恢复</span>'
      : '<span class="badge lock">已到期 · 待审计删除</span>';
    return (
      '<div class="row"><span>主动注销账号 <span class="digest-note">保留 ' +
      esc(r.retention_days) + " 天可恢复 · " + esc(fmtDate(r.delete_after)) +
      " 后释放免费空间</span></span><span>" + state + "</span></div>"
    );
  }
  function renderIdle() {
    return (
      '<div class="row"><span>主动注销账号 <span class="digest-note">' +
      "注销后保留 30 天可恢复，到期删除并腾出免费空间</span></span>" +
      '<span><button type="button" id="cockpit-membership-cancel-btn">' +
      "申请注销</button></span></div>"
    );
  }
  async function mount(el, msgEl, fetchFn, confirmFn) {
    el.innerHTML = renderIdle();
    var btn = typeof document !== "undefined"
      ? document.getElementById("cockpit-membership-cancel-btn") : null;
    if (!btn || !btn.addEventListener) return null;
    btn.addEventListener("click", async function () {
      var confirm = confirmFn ||
        (typeof window !== "undefined" ? window.confirm : null);
      if (!confirm || !confirm("确认注销账号？保留30天可恢复，到期删除。")) {
        if (msgEl) msgEl.textContent = "已取消注销申请，账号不变。";
        return;
      }
      try {
        var r = await callCancel(fetchFn || fetch);
        el.innerHTML = renderCancel(r);
        if (msgEl) msgEl.textContent =
          "注销申请已登记：30天内可恢复，到期删除并腾出免费空间（当前未删数据）。";
      } catch (e) {
        if (msgEl) msgEl.textContent = zhError(e);
      }
    });
    return null;
  }
  var api = {
    callCancel: callCancel, renderCancel: renderCancel,
    renderIdle: renderIdle, validateCancel: validateCancel,
    fmtDate: fmtDate, mount: mount, zhError: zhError,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.MembershipAccountCancel = api;
  if (typeof document !== "undefined") {
    var host = document.getElementById("cockpit-membership-cancel");
    if (host) mount(host, document.getElementById("cockpit-membership-cancel-msg"));
  }
})();
