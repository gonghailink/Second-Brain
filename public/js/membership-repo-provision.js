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
  var TIER_ZH = { free: "免费档", expanded: "扩容档", data_expanded: "数据扩容档", admin: "管理员" };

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
  function fmtBytes(n) {
    if (n == null) return "不限";
    // Exact only, same rule as package page / numeric face /
    // tier-config: quota is admin-settable (数值不写死), so an
    // admin-retuned value must never be rounded away in the
    // label (1025MB is "1025 MB", not "1.0 GB"; 300MB+12345B
    // shows the exact byte count). Malformed counts (fraction,
    // negative, unsafe integer, string) render 未知, never a
    // fake capacity. 改数值不发版.
    if (!Number.isSafeInteger(n) || n < 0) return "未知";
    var gb = 1024 * 1024 * 1024;
    var mb = 1024 * 1024;
    if (n >= gb && (n * 10) % gb === 0) {
      var v = n / gb;
      return (Number.isInteger(v) ? v : v.toFixed(1)) + " GB";
    }
    if (n >= mb && n % mb === 0) return (n / mb) + " MB";
    if (n >= 1024 && n % 1024 === 0) return (n / 1024) + " KB";
    if (n >= 1024) return n + " 字节";
    return n + " B";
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
    // Pooled on-demand (掌舵人 2026-12-23): basic paid 1G logical,
    // only the initial 32MiB segment is planned, further segments
    // grow on demand to max_repo_count; nothing reserved.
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
    if (r.logical_quota_bytes !== r.quota_bytes) bad();
    if (r.physical_reserved_bytes !== 0) bad();
    if (r.tier === "admin") {
      if (r.allocation !== "admin_unlimited" || r.segment_growth !== "none" || r.max_repo_count !== null) bad();
    } else if (r.tier === "free") {
      if (r.quota_bytes !== 4 * 1024 * 1024 || r.repo_count !== 1 || sum !== r.quota_bytes ||
          r.allocation !== "single_repo" || r.segment_growth !== "none" || r.max_repo_count !== 1) bad();
    } else {
      var wantQuota = r.tier === "data_expanded" ? 10 * 1024 * 1024 * 1024 : 1024 * 1024 * 1024;
      if (r.quota_bytes !== wantQuota || r.repo_count !== 1 ||
          sum !== 32 * 1024 * 1024 || r.allocation !== "pooled_on_demand" ||
          r.segment_growth !== "on_demand" || r.max_repo_count !== wantQuota / (32 * 1024 * 1024)) bad();
    }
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
      (r.allocation === "pooled_on_demand" ? " · 按需扩仓" : "") +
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
        '<div class="row"><span>自动建仓状态加载失败，已拦截显示</span></div>';
      if (msgEl) msgEl.textContent = zhError(e);
      return null;
    }
  }
  var api = {
    callRepoProvision: callRepoProvision,
    renderProvision: renderProvision,
    validateProvision: validateProvision,
    fmtBytes: fmtBytes,
    mount: mount,
    zhError: zhError,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.MembershipRepoProvision = api;
  if (typeof document !== "undefined") {
    var host = document.getElementById("cockpit-membership-repo");
    if (host)
      mount(host, document.getElementById("cockpit-membership-repo-msg"));
  }
})();
