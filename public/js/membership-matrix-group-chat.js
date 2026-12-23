// Matrix group-chat client: 普通单聊 / 中等群聊有限制 /
// 高级矩阵群聊多AI. Bad payload (price not null / purchasable
// / tier limits wrong / medium claiming matrix) throws.
(function () {
  "use strict";
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  // max_groups is admin-settable config (数值不写死): validate
  // shape + superset monotonicity only, never pin the numbers.
  var EXPECT = [
    ["basic", "none", 0, false],
    ["medium", "limited", 10, false],
    ["advanced", "matrix", 200, true],
  ];
  function bad() { throw new Error("bad_matrix_group_chat_response"); }
  function validateMatrixGroupChat(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) bad();
    if (!r.single || r.single.allowed !== true || r.single.price !== null) bad();
    if (!Array.isArray(r.tiers) || r.tiers.length !== 3) bad();
    r.tiers.forEach(function (t, i) {
      if (!t || t.tier !== EXPECT[i][0] || t.level !== EXPECT[i][1] ||
          !Number.isSafeInteger(t.max_groups) || t.max_groups < 0 ||
          (i > 0 && t.max_groups < r.tiers[i - 1].max_groups) ||
          t.max_members !== EXPECT[i][2] ||
          t.multi_ai !== EXPECT[i][3] || t.price !== null || t.purchasable !== false) bad();
    });
    var cur = null;
    r.tiers.forEach(function (t) { if (t.tier === r.current_tier) cur = t; });
    if (!cur || !r.group || r.group.level !== cur.level ||
        r.group.max_groups !== cur.max_groups || r.group.max_members !== cur.max_members ||
        r.group.multi_ai !== cur.multi_ai ||
        r.group.allowed !== (cur.level !== "none") ||
        r.group.price !== null || r.group.purchasable !== false) bad();
    if (!r.matrix_dev_use || r.matrix_dev_use.allowed !== (cur.level === "matrix") ||
        r.matrix_dev_use.price !== null) bad();
    return r;
  }
  function renderMatrixGroupChat(r) {
    validateMatrixGroupChat(r);
    function row(label, state) {
      return '<div class="row"><span>' + esc(label) + '</span><span>' + esc(state) + "</span></div>";
    }
    var rows = r.tiers.map(function (t) {
      var desc = t.level === "none" ? "只能单聊"
        : t.level === "limited" ? "群聊有限制 · 最多" + t.max_groups + "群/" + t.max_members + "人"
        : "矩阵群聊 · 多AI开会 · 最多" + t.max_groups + "群/" + t.max_members + "人";
      return row(t.label_zh + "用户", desc);
    }).join("");
    return '<div class="matrix-group-chat"><h3>矩阵社交</h3>' +
      row("单聊", "基础功能，人人可用") + rows +
      row("群聊", r.group.allowed ? "已开通" : "付费功能 · 价格待定") +
      row("矩阵开发和使用", r.matrix_dev_use.allowed ? "已开通" : "高级矩阵群聊开通后可用") +
      "</div>";
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var res = await (fetchFn || fetch)("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "matrix_group_chat", args: [] }),
      });
      var j = await res.json();
      if (!j.ok) throw new Error(j.reason || res.status);
      el.innerHTML = renderMatrixGroupChat(j.result);
      if (msgEl) msgEl.textContent = "";
    } catch (e) {
      if (msgEl) msgEl.textContent = "矩阵社交群聊暂不可用";
    }
  }
  var api = { validateMatrixGroupChat: validateMatrixGroupChat, renderMatrixGroupChat: renderMatrixGroupChat , mount: mount};
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.MembershipMatrixGroupChat = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-membership-matrix-group-chat");
      if (el) mount(el, document.getElementById("cockpit-membership-matrix-group-chat-msg"));
    });
  }
})();
