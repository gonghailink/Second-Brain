// Cockpit membership auto repo provision client (自动建仓前端面).
// Reads the mother-internal repo_provision plan face through the
// cockpit UI call line (session cookie, same origin): registering
// auto-creates a free Artifacts repo, paying auto-upgrades it
// (掌舵人 2026-12-23). Plan-only skeleton: real_repo_created must
// stay false here — a payload claiming a real repo, a non-null
// price, or an inconsistent state is refused whole (fail-closed,
// no fake provisioned repo). price=null, never purchasable.
// No polling, no keys, read-only; this client creates nothing.
(function () {
  "use strict";
  var TIER_ZH = { free: "免费档", expanded: "扩容档", admin: "管理员" };
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function fmtBytes(n) {
    if (n == null) return "不限";
    var v = Number(n);
    if (!isFinite(v) || v < 0) return "未知";
    if (v >= 1024 * 1024) return (v / (1024 * 1024)).toFixed(v % (1024 * 1024) ? 1 : 0) + " MB";
    if (v >= 1024) return (v / 1024).toFixed(v % 1024 ? 1 : 0) + " KB";
    return v + " B";
  }
  function validateProvision(r) {
    var bad = function () { throw new Error("bad_repo_provision_response"); };
    if (!r || r.ok !== true || !TIER_ZH[r.tier]) bad();
    if (r.price !== null || r.purchasable !== false) bad();
    if (r.namespace !== "customers" || r.template !== "templates/user-brain-template" || r.fork !== "shallow") bad();
    if (!/^user-[a-z0-9][a-z0-9-]{2,63}$/.test(r.repo || "")) bad();
    if (r.real_repo_created !== false) bad();
    if (r.upgrade_sku !== "storage_expanded") bad();
    if (r.upgrade_available !== (r.tier === "free")) bad();
    if (r.tier === "admin" ? r.quota_bytes !== null : !(r.quota_bytes > 0)) bad();
    // Multi-repo split must sum to the tier quota, each repo at or
    // under the 32MiB cap: paid 50MiB is 32+18 over two repos,
    // never a single 50MiB repo.
    if (r.per_repo_cap_bytes !== 32 * 1024 * 1024) bad();
    if (!Array.isArray(r.repos) || r.repo_count !== r.repos.length || !r.repos.length) bad();
    if (r.repos[0].repo !== r.repo) bad();
    var sum = 0;
    for (var i = 0; i < r.repos.length; i++) {
      var part = r.repos[i];
      if (!/^user-[a-z0-9][a-z0-9-]{2,63}$/.test(part.repo || "")) bad();
      if (r.tier === "admin") { if (part.quota_bytes !== null) bad(); }
      else {
        if (!(part.quota_bytes > 0) || part.quota_bytes > 32 * 1024 * 1024) bad();
        sum += part.quota_bytes;
      }
    }
    if (r.tier !== "admin" && sum !== r.quota_bytes) bad();
    if (r.tier === "free" && (r.quota_bytes !== 4 * 1024 * 1024 || r.repo_count !== 1)) bad();
    if (r.tier === "expanded" && (r.quota_bytes !== 50 * 1024 * 1024 || r.repo_count !== 2)) bad();
    if (r.action === "create_free_repo") {
      if (r.state !== "pending_creation" || r.awaiting_helmsman_nod !== true) bad();
    } else if (r.action === "already_provisioned") {
      if (r.state !== "provisioned" || r.awaiting_helmsman_nod !== false) bad();
    } else bad();
    return r;
  }
  async function callRepoProvision(fetchFn) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        column: "membership-switch",
        method: "repo_provision",
        args: [],
      }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    return validateProvision(j.result);
  }
  function renderProvision(r) {
    var state = r.state === "provisioned"
      ? '<span class="badge">已开通</span>'
      : '<span class="badge lock">待开通</span>';
    var upgrade = r.upgrade_available
      ? ' <span class="badge lock">升级会员自动扩容 · 价格待定</span>'
      : "";
    return (
      '<div class="row"><span>注册自动建免费仓 <span class="digest-note">' +
      esc(r.repo) +
      "</span></span><span>" +
      esc(TIER_ZH[r.tier]) +
      " · " +
      esc(fmtBytes(r.quota_bytes)) +
      (r.repo_count > 1 ? " · " + r.repo_count + "仓" : "") +
      " " + state + upgrade +
      "</span></div>"
    );
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var r = await callRepoProvision(fetchFn || fetch);
      el.innerHTML = renderProvision(r);
      if (msgEl) msgEl.textContent = r.state === "provisioned"
        ? "你的用户仓已开通，付费后自动升级扩容。"
        : "注册即自动建免费仓，仓待开通；付费后自动升级扩容。";
      return r;
    } catch (e) {
      el.innerHTML =
        '<div class="row"><span>自动建仓状态加载失败（fail-closed）</span></div>';
      if (msgEl) msgEl.textContent = "契约失败 fail-closed：" + e.message;
      return null;
    }
  }
  var api = {
    callRepoProvision: callRepoProvision,
    renderProvision: renderProvision,
    validateProvision: validateProvision,
    fmtBytes: fmtBytes,
    mount: mount,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.MembershipRepoProvision = api;
  if (typeof document !== "undefined") {
    var host = document.getElementById("cockpit-membership-repo");
    if (host)
      mount(host, document.getElementById("cockpit-membership-repo-msg"));
  }
})();
