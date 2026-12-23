// Cockpit health panel client (健康栏目面板面).
// Mother health through /cockpit/api/call health/check
// (session cookie, same origin; backend runs SELECT 1 on D1).
// Honest boundaries pinned in validation: ok and d1 must
// agree (reachable<->ok, unreachable<->not ok), checked_at
// must be a real ISO timestamp, no payload/content fields.
// Degraded renders degraded — never fakes healthy.
// Malformed payloads refused whole (fail-closed).
// No polling, no keys.
(function () {
  "use strict";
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
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function bad() {
    throw new Error("bad_health_response");
  }
  function validateHealth(r) {
    if (
      !r ||
      typeof r.ok !== "boolean" ||
      (r.d1 !== "reachable" && r.d1 !== "unreachable") ||
      (r.ok && r.d1 !== "reachable") ||
      (!r.ok && r.d1 !== "unreachable") ||
      typeof r.checked_at !== "string" ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(r.checked_at) ||
      Number.isNaN(Date.parse(r.checked_at)) ||
      "content" in r ||
      "payload" in r
    )
      bad();
    return r;
  }
  async function callCheck(fetchFn) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "health", method: "check", args: [] }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    return validateHealth(j.result);
  }
  function renderHealth(r) {
    validateHealth(r);
    var when = esc(r.checked_at.slice(0, 19).replace("T", " "));
    if (r.ok) {
      return (
        '<div class="row"><span>母体健康</span><span>' +
        '<span class="digest-note">数据库可达 · 检查于 ' +
        when +
        "</span></span></div>"
      );
    }
    return (
      '<div class="row"><span>母体降级</span><span>' +
      '<span class="digest-note">数据库不可达 · 检查于 ' +
      when +
      "</span></span></div>"
    );
  }
  function mount(el, msgEl, fetchFn) {
    el.innerHTML =
      '<button type="button" id="cockpit-health-check">检查母体健康</button>' +
      '<div id="cockpit-health-result"></div>';
    var btn = el.querySelector("#cockpit-health-check");
    if (!btn || !btn.addEventListener) return null;
    btn.addEventListener("click", async function () {
      var out = el.querySelector("#cockpit-health-result");
      try {
        out.innerHTML = renderHealth(await callCheck(fetchFn || fetch));
        if (msgEl) msgEl.textContent = "";
      } catch (e) {
        out.innerHTML =
          '<div class="row"><span>健康读取失败，已拦截显示</span></div>';
        if (msgEl) msgEl.textContent = zhError(e);
      }
    });
    return el;
  }
  var api = {
    callCheck: callCheck,
    renderHealth: renderHealth,
    validateHealth: validateHealth,
    zhError: zhError, mount: mount,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CockpitHealth = api;
  if (typeof document !== "undefined") {
    var host = document.getElementById("cockpit-health");
    if (host) mount(host, document.getElementById("cockpit-health-msg"));
  }
})();
