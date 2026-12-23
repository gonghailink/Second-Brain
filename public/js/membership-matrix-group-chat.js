// Matrix group-chat client: single chat free, group chat is a
// paid matrix_social switch; without it no matrix dev/use.
// Bad payload (price not null / purchasable / single closed /
// dev-use open while group closed) throws fail-closed.
(function () {
  "use strict";
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function validateMatrixGroupChat(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false)
      throw new Error("bad_matrix_group_chat_response");
    if (!r.single || r.single.allowed !== true || r.single.price !== null)
      throw new Error("bad_matrix_group_chat_response");
    if (!r.group || typeof r.group.allowed !== "boolean" ||
        r.group.price !== null || r.group.purchasable !== false)
      throw new Error("bad_matrix_group_chat_response");
    if (!r.matrix_dev_use || r.matrix_dev_use.allowed !== r.group.allowed ||
        r.matrix_dev_use.price !== null)
      throw new Error("bad_matrix_group_chat_response");
    return r;
  }
  function renderMatrixGroupChat(r) {
    validateMatrixGroupChat(r);
    function row(label, state) {
      return '<div class="row"><span>' + esc(label) + '</span><span>' + esc(state) + "</span></div>";
    }
    return '<div class="matrix-group-chat"><h3>矩阵社交</h3>' +
      row("单聊", "基础功能，人人可用") +
      row("群聊", r.group.allowed ? "已开通" : "付费功能 · 价格待定") +
      row("矩阵开发和使用", r.matrix_dev_use.allowed ? "已开通" : "开通群聊后可用") +
      "</div>";
  }
  var api = { validateMatrixGroupChat: validateMatrixGroupChat, renderMatrixGroupChat: renderMatrixGroupChat };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.MembershipMatrixGroupChat = api;
})();
