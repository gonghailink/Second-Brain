// Cockpit membership storage capacity client (储存容量前端面).
// Reads the mother-internal storage_quota face through the cockpit
// UI call line (session cookie, same origin): free capacity is
// deliberately small, upgrading membership expands it (掌舵人
// 2026-12-23). price=null: upgrade is shown as 价格待定, never
// purchasable. A malformed payload (non-null price, purchasable,
// unknown tier, bad quota numbers) is refused whole — fail-closed,
// no fake capacity. Used-bytes source (user Artifacts repo) is not
// wired yet, so mount reports 0 and labels 用量待用户仓接线 rather
// than inventing usage. No polling, no keys, read-only.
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
  function validateQuota(r) {
    if (!r || r.ok !== true || !TIER_ZH[r.tier]) throw new Error("bad_storage_quota_response");
    if (r.price !== null || r.purchasable !== false) throw new Error("bad_storage_quota_response");
    if (r.per_repo_cap_bytes !== 32 * 1024 * 1024) throw new Error("bad_storage_quota_response");
    // Pooled reuse (掌舵人 2026-12-23): basic paid 1G is logical,
    // zero physically reserved, segments grow on demand.
    if (r.physical_reserved_bytes !== 0) throw new Error("bad_storage_quota_response");
    if (r.tier === "admin") {
      if (r.quota_bytes !== null || r.logical_quota_bytes !== null ||
          r.allocation !== "admin_unlimited" || r.max_repo_count !== null ||
          r.over_quota !== false || r.repo_count !== 1) throw new Error("bad_storage_quota_response");
    } else {
      // Quota values are admin-settable config (数值不写死):
      // validate shape/relations only, never pin the numbers —
      // a retune (中档 1G→2G) must render without a new release.
      if (!Number.isSafeInteger(r.quota_bytes) || !(r.quota_bytes > 0) ||
          r.logical_quota_bytes !== r.quota_bytes ||
          !(r.remaining_bytes >= 0) || typeof r.over_quota !== "boolean" ||
          r.repo_count !== 1 ||
          r.max_repo_count !== Math.ceil(r.quota_bytes / (32 * 1024 * 1024)) ||
          (r.next_tier_quota_bytes != null &&
            !(Number.isSafeInteger(r.next_tier_quota_bytes) &&
              r.next_tier_quota_bytes > r.quota_bytes)) ||
          (r.config_source != null && r.config_source !== "default" &&
            r.config_source !== "stored") ||
          (r.config_version != null &&
            !(Number.isSafeInteger(r.config_version) && r.config_version >= 0)) ||
          (r.tier === "free" && r.allocation !== "single_repo") ||
          (r.tier !== "free" && r.allocation !== "pooled_logical"))
        throw new Error("bad_storage_quota_response");
    }
    if (!(r.used_bytes >= 0)) throw new Error("bad_storage_quota_response");
    return r;
  }
  async function callStorageQuota(fetchFn, usedBytes) {
    var used = usedBytes == null ? 0 : usedBytes;
    if (typeof used !== "number" || !isFinite(used) || used < 0)
      throw new Error("invalid_used_bytes");
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        column: "membership-switch",
        method: "storage_quota",
        args: [Math.floor(used)],
      }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    return validateQuota(j.result);
  }
  function renderQuota(r) {
    var pct =
      r.quota_bytes && r.usage_ratio != null
        ? Math.min(100, Math.max(0, Math.round(r.usage_ratio * 100)))
        : 0;
    var upgrade = r.upgrade_available
      ? ' <span class="badge lock">升级会员扩容 · 价格待定</span>'
      : "";
    var over = r.over_quota ? ' <span class="badge lock">已超容量</span>' : "";
    return (
      '<div class="row"><span>储存容量 <span class="digest-note">' +
      esc(TIER_ZH[r.tier]) +
      "</span></span><span>" +
      esc(fmtBytes(r.used_bytes)) +
      " / " +
      esc(fmtBytes(r.quota_bytes)) +
      (r.allocation === "pooled_logical" ? " · 按需扩仓" : "") +
      (r.remaining_bytes == null ? "" : " · 剩余 " + esc(fmtBytes(r.remaining_bytes))) +
      over +
      upgrade +
      '</span></div><div class="storage-bar" role="progressbar" aria-valuenow="' +
      pct +
      '" aria-valuemin="0" aria-valuemax="100" style="height:6px;background:var(--border,#333);border-radius:3px;overflow:hidden"><div style="height:100%;width:' +
      pct +
      "%;background:" +
      (r.over_quota ? "#e5484d" : "var(--accent,#4caf50)") +
      '"></div></div>'
    );
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var r = await callStorageQuota(fetchFn || fetch, 0);
      el.innerHTML = renderQuota(r);
      if (msgEl) msgEl.textContent = "用量待用户仓接线，容量档为会员真账判定。";
      return r;
    } catch (e) {
      el.innerHTML =
        '<div class="row"><span>储存容量加载失败，已拦截显示</span></div>';
      if (msgEl) msgEl.textContent = zhError(e);
      return null;
    }
  }
  var api = {
    callStorageQuota: callStorageQuota,
    renderQuota: renderQuota,
    validateQuota: validateQuota,
    fmtBytes: fmtBytes,
    mount: mount,
    zhError: zhError,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.MembershipStorage = api;
  if (typeof document !== "undefined") {
    var host = document.getElementById("cockpit-membership-storage");
    if (host)
      mount(host, document.getElementById("cockpit-membership-storage-msg"));
  }
})();
