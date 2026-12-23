// Cockpit backup panel client (备份栏目面板面).
// Readback metadata + keep2 plan through /cockpit/api/call
// backup/verify_readback and backup/keep2_plan (session cookie,
// same origin; backend scopes to the session user's workspaces,
// entry content never selected). Honest boundaries pinned in
// validation: r2_package_verified must stay false (R2 cold
// package not bound into the UI — no fake verified claim),
// deletable must stay empty and deletion reserved for helmsman
// approval. Malformed payloads refused whole (fail-closed).
// No polling, no keys, panel never deletes anything.
(function () {
  "use strict";
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function bad() {
    throw new Error("bad_backup_response");
  }
  function nonNegInt(n) {
    return typeof n === "number" && Number.isInteger(n) && n >= 0;
  }
  function validateReadback(r) {
    if (
      !r ||
      r.readback_ok !== true ||
      !Array.isArray(r.workspaces) ||
      !nonNegInt(r.total_entries) ||
      !nonNegInt(r.total_versions) ||
      r.r2_package_verified !== false ||
      r.keep_latest !== 2 ||
      r.deletion !== "reserved_helmsman_approval" ||
      r.scope !== "session_workspaces"
    )
      bad();
    var entries = 0;
    var versions = 0;
    for (var i = 0; i < r.workspaces.length; i++) {
      var w = r.workspaces[i];
      if (
        !w ||
        typeof w.workspace_id !== "string" ||
        !w.workspace_id ||
        !nonNegInt(w.entries) ||
        !nonNegInt(w.versions) ||
        !(w.latest_at === null || typeof w.latest_at === "number") ||
        "content" in w ||
        "payload" in w
      )
        bad();
      entries += w.entries;
      versions += w.versions;
    }
    if (entries !== r.total_entries || versions !== r.total_versions) bad();
    return r;
  }
  function validatePlan(r) {
    if (
      !r ||
      r.ok !== true ||
      r.keep_latest !== 2 ||
      !nonNegInt(r.workspaces) ||
      !nonNegInt(r.entries) ||
      r.r2_package_verified !== false ||
      !Array.isArray(r.deletable) ||
      r.deletable.length !== 0 ||
      r.deletion !== "reserved_helmsman_approval" ||
      r.scope !== "session_workspaces" ||
      r.price !== null
    )
      bad();
    return r;
  }
  async function call(method, fetchFn) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "backup", method: method, args: [] }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    return j.result;
  }
  async function callReadback(fetchFn) {
    return validateReadback(await call("verify_readback", fetchFn));
  }
  async function callPlan(fetchFn) {
    return validatePlan(await call("keep2_plan", fetchFn));
  }
  function renderReadback(r) {
    validateReadback(r);
    var rows = r.workspaces.length
      ? r.workspaces
          .map(function (w) {
            return (
              '<div class="row"><span>' +
              esc(w.workspace_id) +
              '</span><span><span class="digest-note">条目 ' +
              esc(w.entries) +
              " · 版本 " +
              esc(w.versions) +
              (w.latest_at
                ? " · 最新 " + esc(new Date(w.latest_at).toISOString().slice(0, 10))
                : "") +
              "</span></span></div>"
            );
          })
          .join("")
      : '<div class="row"><span>暂无工作区</span></div>';
    return (
      rows +
      '<p class="digest-note">共 条目 ' +
      esc(r.total_entries) +
      " · 版本 " +
      esc(r.total_versions) +
      " · R2冷包未验证（未接UI，不冒充）· 删除保留待掌舵人批准</p>"
    );
  }
  function renderPlan(r) {
    validatePlan(r);
    return (
      '<div class="row"><span>保留最新 2 份加密冷包</span>' +
      '<span><span class="digest-note">工作区 ' +
      esc(r.workspaces) +
      " · 条目 " +
      esc(r.entries) +
      " · 可删 0</span></span></div>" +
      '<p class="digest-note">旧包删除保留待掌舵人批准 · R2冷包未验证</p>'
    );
  }
  function mount(el, msgEl, fetchFn) {
    el.innerHTML =
      '<button type="button" id="cockpit-backup-readback">校验备份回读</button>' +
      '<button type="button" id="cockpit-backup-plan">查看保留计划</button>' +
      '<div id="cockpit-backup-result"></div>';
    var q = el.querySelector("#cockpit-backup-readback");
    var v = el.querySelector("#cockpit-backup-plan");
    if (!q || !q.addEventListener || !v || !v.addEventListener) return null;
    function wire(btn, fn, render) {
      btn.addEventListener("click", async function () {
        var out = el.querySelector("#cockpit-backup-result");
        try {
          out.innerHTML = render(await fn(fetchFn || fetch));
          if (msgEl) msgEl.textContent = "";
        } catch (e) {
          out.innerHTML =
            '<div class="row"><span>备份读取失败（fail-closed）</span></div>';
          if (msgEl) msgEl.textContent = "契约失败 fail-closed：" + e.message;
        }
      });
    }
    wire(q, callReadback, renderReadback);
    wire(v, callPlan, renderPlan);
    return el;
  }
  var api = {
    callReadback: callReadback,
    callPlan: callPlan,
    renderReadback: renderReadback,
    renderPlan: renderPlan,
    validateReadback: validateReadback,
    validatePlan: validatePlan,
    mount: mount,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CockpitBackup = api;
  if (typeof document !== "undefined") {
    var host = document.getElementById("cockpit-backup");
    if (host) mount(host, document.getElementById("cockpit-backup-msg"));
  }
})();
