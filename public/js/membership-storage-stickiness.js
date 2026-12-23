// Paid 1G use-freely stickiness client (掌舵人 2026-12-23:
// 付费后1G随便用). Renders milestones + remaining estimate from
// the storage_stickiness face. Bad payload (price not null /
// purchasable / throttling / wrong tier quota / downgrade deletes
// data / remaining inconsistent) refused whole — fail-closed.
// Usage source not wired yet: mount reports 0/0 and labels it,
// never invents usage. No polling, no keys, read-only.
(function () {
  "use strict";
  var QUOTA = {
    free: 4 * 1024 * 1024,
    expanded: 1024 * 1024 * 1024,
    data_expanded: 10 * 1024 * 1024 * 1024,
    admin: null,
  };
  var STAGES = ["just_started", "growing", "settled", "deep", "near_full", "over_quota"];
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function bad() { throw new Error("bad_storage_stickiness_response"); }
  function validateStickiness(r) {
    if (!r || r.ok !== true || !(r.tier in QUOTA)) bad();
    if (r.price !== null || r.purchasable !== false) bad();
    if (r.throttling !== false || r.warning_threshold_ratio !== 0.9) bad();
    if (r.on_downgrade !== "readonly_export" || r.data_deleted_on_downgrade !== false) bad();
    if (r.quota_bytes !== QUOTA[r.tier]) bad();
    if (r.use_freely !== (r.tier !== "free")) bad();
    if (!(r.used_bytes >= 0) || !(r.item_count >= 0) || STAGES.indexOf(r.stage) < 0) bad();
    if (r.quota_bytes !== null) {
      if (r.remaining_bytes !== Math.max(r.quota_bytes - r.used_bytes, 0)) bad();
      if (r.over_quota !== (r.used_bytes > r.quota_bytes)) bad();
      if (r.estimated_remaining_articles !== Math.floor(r.remaining_bytes / 8192)) bad();
    } else if (r.remaining_bytes !== null || r.over_quota !== false) bad();
    if (typeof r.headline_zh !== "string" || !r.headline_zh) bad();
    return r;
  }
  function renderStickiness(r) {
    validateStickiness(r);
    var remain = r.estimated_remaining_articles == null
      ? "不限"
      : "约" + r.estimated_remaining_articles + "篇";
    return '<div class="row"><span>' + esc(r.headline_zh) + "</span><span>" +
      esc(r.stage_zh || "") + " · 已存 " + esc(r.item_count) + " 篇 · 还能存" +
      esc(remain) + (r.use_freely ? " · 不限速" : " · 升级解锁") +
      (r.warn_now ? ' <span class="badge lock">快满了</span>' : "") +
      "</span></div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          column: "membership-switch", method: "storage_stickiness", args: [0, 0],
        }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      var r = validateStickiness(j.result);
      el.innerHTML = renderStickiness(r);
      if (msgEl) msgEl.textContent = "用量待用户仓接线，档位为会员真账判定；降级只读可导出，不删数据。";
      return r;
    } catch (e) {
      el.innerHTML = '<div class="row"><span>容量粘性面加载失败（fail-closed）</span></div>';
      if (msgEl) msgEl.textContent = "契约失败 fail-closed：" + e.message;
      return null;
    }
  }
  var api = { validateStickiness: validateStickiness, renderStickiness: renderStickiness, mount: mount };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.MembershipStorageStickiness = api;
  if (typeof document !== "undefined") {
    var host = document.getElementById("cockpit-membership-storage-stickiness");
    if (host) mount(host, document.getElementById("cockpit-membership-storage-stickiness-msg"));
  }
})();
