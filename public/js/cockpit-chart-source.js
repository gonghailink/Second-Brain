// Cockpit user chart-source entry (线图两类定版 2026-12-19 第二类:
// 用户自添加数据接口与来源, 十二图自选查看分析). Frontend entry
// for the existing chart.add_source backend face (whitelist in
// src/lib/cockpit-ui-api-core.ts, registration in chart-pref-core.ts):
// kind is fixed "user" here — mother sources stay platform/admin
// only and are not offered in this form. The user key itself is
// NEVER typed or sent: only a key_ref reference name is registered
// (钥匙存用户层不进总线, 只查看分析不碰交易托管). Local
// validation mirrors the backend口径 (sid/key_ref shape +
// credential-value shape refusal) so garbage is refused with zero
// requests; backend errors surface, never fake success.
(function () {
  "use strict";
  var SID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
  var KEY_REF_RE = /^[A-Za-z0-9][A-Za-z0-9._/-]{0,127}$/;
  var KEY_VALUE_SHAPE =
    /^(sk-|ghp_|gho_|github_pat_|xox[bap]-|AKIA|AIza|-----BEGIN)|^[A-Za-z0-9+/=_-]{40,}$/;

  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // Same refusal codes as parseChartAddSourceArgs backend-side.
  function validateSourceInput(sid, keyRef) {
    if (typeof sid !== "string" || !SID_RE.test(sid)) throw new Error("bad_sid");
    if (keyRef === null || keyRef === undefined || keyRef === "")
      throw new Error("user_key_ref_required");
    if (
      typeof keyRef !== "string" ||
      !KEY_REF_RE.test(keyRef) ||
      KEY_VALUE_SHAPE.test(keyRef)
    )
      throw new Error("bad_key_ref");
    return { sid: sid, kind: "user", key_ref: keyRef };
  }

  function validateAddResult(result, input) {
    if (
      !result ||
      result.sid !== input.sid ||
      result.kind !== "user" ||
      result.key_ref !== input.key_ref
    )
      throw new Error("bad_add_source_response");
    return result;
  }

  async function callAddSource(fetchFn, sid, keyRef) {
    var input = validateSourceInput(sid, keyRef);
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        column: "chart",
        method: "add_source",
        args: [input],
      }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    return validateAddResult(j.result, input);
  }

  function renderForm() {
    return (
      '<div class="row"><span>自添加数据源</span>' +
      '<span class="digest-note">只登记钥匙引用名，不填钥匙值；只查看分析</span></div>' +
      '<div class="row">' +
      '<input id="cockpit-chart-source-sid" type="text" maxlength="64" ' +
      'placeholder="源名称，如 stablecoin" aria-label="数据源名称">' +
      '<input id="cockpit-chart-source-keyref" type="text" maxlength="128" ' +
      'placeholder="钥匙引用名，如 my-key" aria-label="钥匙引用名">' +
      '<button type="button" id="cockpit-chart-source-add">添加源</button>' +
      "</div>"
    );
  }

  function renderAdded(result) {
    return (
      '<div class="row"><span>已添加源 ' +
      esc(result.sid) +
      '</span><span class="digest-note">引用名 ' +
      esc(result.key_ref) +
      " · 只查看分析</span></div>"
    );
  }

  function mount(el, msgEl, fetchFn) {
    el.innerHTML = renderForm();
    var btn =
      typeof el.querySelector === "function"
        ? el.querySelector("#cockpit-chart-source-add")
        : null;
    if (!btn || typeof btn.addEventListener !== "function") return null;
    btn.addEventListener("click", async function () {
      var sidEl = el.querySelector("#cockpit-chart-source-sid");
      var keyEl = el.querySelector("#cockpit-chart-source-keyref");
      try {
        var addP = callAddSource(
          fetchFn || fetch,
          sidEl && sidEl.value ? sidEl.value.trim() : "",
          keyEl && keyEl.value ? keyEl.value.trim() : "",
        );
        var r = await (typeof window !== "undefined" && window.CockpitSounds
          ? window.CockpitSounds.outcome(addP)
          : addP);
        el.innerHTML = renderForm() + renderAdded(r);
        if (msgEl) msgEl.textContent = "";
        mount(el, msgEl, fetchFn);
      } catch (e) {
        if (msgEl) msgEl.textContent = "添加源失败 fail-closed：" + e.message;
      }
    });
    return btn;
  }

  var api = {
    validateSourceInput: validateSourceInput,
    validateAddResult: validateAddResult,
    callAddSource: callAddSource,
    renderForm: renderForm,
    renderAdded: renderAdded,
    mount: mount,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CockpitChartSource = api;
  if (typeof document !== "undefined") {
    var host = document.getElementById("cockpit-chart-source");
    if (host)
      mount(host, document.getElementById("cockpit-chart-source-msg"));
  }
})();
