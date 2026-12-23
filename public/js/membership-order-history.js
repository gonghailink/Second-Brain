// Cockpit membership order history client (前端订单历史渲染).
// Reads the mother-internal my_orders face through the cockpit UI
// call line (session cookie, same origin); member sees only their
// own orders (backend session-scopes it). price=null rows render
// 价格待定; a malformed payload (non-array orders, non-null price,
// missing id/status) is refused whole — fail-closed, no fake rows.
// No polling, no keys, read-only.
(function () {
  "use strict";
  var FEATURE_ZH = {
    matrix_social: "矩阵社交",
    data_sale: "数据售卖",
    byo_key_ai: "自带Key AI",
    platform_compute: "平台算力",
    advanced_charts: "高级线图",
  };
  var STATUS_ZH = {
    pending: "待支付",
    cancelled: "已取消",
    expired: "已过期",
    fulfilled: "已完成",
    refunded: "已退款",
  };
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function fmtTime(ms) {
    var n = Number(ms);
    if (!isFinite(n) || n <= 0) return "时间未知";
    var d = new Date(n);
    function p(x) {
      return (x < 10 ? "0" : "") + x;
    }
    return (
      d.getFullYear() +
      "-" +
      p(d.getMonth() + 1) +
      "-" +
      p(d.getDate()) +
      " " +
      p(d.getHours()) +
      ":" +
      p(d.getMinutes())
    );
  }
  function validateOrders(result) {
    if (!result || result.ok !== true || !Array.isArray(result.orders))
      throw new Error("bad_my_orders_response");
    result.orders.forEach(function (o) {
      if (
        !o ||
        typeof o.order_id !== "string" ||
        !o.order_id ||
        typeof o.status !== "string" ||
        !o.status ||
        o.price !== null
      )
        throw new Error("bad_my_orders_response");
    });
    return result.orders;
  }
  async function callMyOrders(fetchFn, limit) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        column: "membership-switch",
        method: "my_orders",
        args: [limit || 50],
      }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    validateOrders(j.result);
    return j.result;
  }
  function renderOrders(orders) {
    if (!orders || !orders.length)
      return '<div class="row"><span>暂无订单</span></div>';
    return orders
      .map(function (o) {
        var label = FEATURE_ZH[o.sku] || FEATURE_ZH[o.feature_key] || o.sku || o.feature_key;
        var status = STATUS_ZH[o.status] || o.status;
        var extra =
          o.status === "pending" && o.pending_expires_at
            ? " · 过期 " + fmtTime(o.pending_expires_at)
            : "";
        return (
          '<div class="row"><span>' +
          esc(label) +
          ' <span class="digest-note">' +
          esc(o.order_id) +
          "</span></span><span>" +
          esc(fmtTime(o.created_at)) +
          esc(extra) +
          ' <span class="badge ' +
          (o.status === "fulfilled" ? "lit" : "lock") +
          '">' +
          esc(status) +
          '</span> <span class="digest-note">价格待定</span></span></div>'
        );
      })
      .join("");
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var r = await callMyOrders(fetchFn || fetch);
      el.innerHTML = renderOrders(r.orders);
      return r;
    } catch (e) {
      el.innerHTML =
        '<div class="row"><span>订单历史加载失败（fail-closed）</span></div>';
      if (msgEl) msgEl.textContent = "契约失败 fail-closed：" + e.message;
      return null;
    }
  }
  var api = {
    callMyOrders: callMyOrders,
    renderOrders: renderOrders,
    validateOrders: validateOrders,
    fmtTime: fmtTime,
    mount: mount,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.MembershipOrderHistory = api;
  if (typeof document !== "undefined") {
    var host = document.getElementById("cockpit-membership-orders");
    if (host)
      mount(host, document.getElementById("cockpit-membership-orders-msg"));
  }
})();
