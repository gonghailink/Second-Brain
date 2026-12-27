// Cockpit membership order history client (前端订单历史渲染).
// Reads the mother-internal my_orders face through the cockpit UI
// call line (session cookie, same origin); member sees only their
// own orders (backend session-scopes it). price=null rows render
// 价格待定; a malformed payload (non-array orders, non-null price,
// missing id/status) is refused whole — fail-closed, no fake rows.
// Pending rows wire the backend cancel_order face (own pending
// only, price=null, no money moves); settled rows get no button.
// No polling, no keys.
(function () {
  "use strict";
  var FEATURE_ZH = {
    chart_basic: "基础线图",
    brain_navigate: "大脑导航",
    matrix_social: "矩阵社交群聊",
    data_sale: "数据售卖",
    byo_key_ai: "自带Key AI",
    platform_compute: "平台算力",
    advanced_charts: "高级线图",
    storage_expanded: "储存扩容",
    virtual_shop: "虚拟世界店铺（另外收费）",
    virtual_ads: "广告位（另外收费）",
    bundle_data_charts: "数据+线图",
    iot_connect: "万物互联",
    data_interface: "数据接口",
    choose_one_data_source: "自选一个数据源",
    group_chat: "群聊",
    iot_data: "万物互联数据",
    own_data_source: "自带数据源",
    all_data_by_category: "所有数据按类型",
    data_api: "数据接口大额度",
    matrix_group_chat: "矩阵群聊（预留）",
  };
  var STATUS_ZH = {
    pending: "待支付",
    paid: "已支付",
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
  // User-facing errors stay zh: internal codes / network text
  // never leak raw english to the member (fail-closed semantics
  // unchanged, only the wording is human).
  function zhError(e) {
    var m = e && e.message ? String(e.message) : "";
    if (m === "bad_my_orders_response" || m === "bad_cancel_order_response")
      return "订单数据异常，已拦截显示，请稍后重试";
    if (/[\u4e00-\u9fff]/.test(m)) return m.slice(0, 120);
    return "网络或服务异常，请稍后重试";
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
    if (!result || result.ok !== true || !Array.isArray(result.orders) || result.price !== null)
      throw new Error("bad_my_orders_response");
    result.orders.forEach(function (o) {
      if (
        !o ||
        typeof o.order_id !== "string" ||
        !o.order_id ||
        typeof o.status !== "string" ||
        !o.status ||
        (!(typeof o.sku === "string" && o.sku) &&
          !(typeof o.feature_key === "string" && o.feature_key)) ||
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
  function validateCancel(result, orderId) {
    // Backend reject (not cancellable / not found / external) rides
    // result.ok=false with a zh message under the wrapper ok=true;
    // surface that message instead of a generic bad-payload error.
    if (result && result.ok === false && result.price === null) {
      var m =
        typeof result.message === "string" && result.message
          ? result.message.slice(0, 120)
          : "订单不可取消";
      throw new Error(m);
    }
    if (
      !result ||
      result.ok !== true ||
      result.order_id !== orderId ||
      result.status !== "cancelled" ||
      result.price !== null
    )
      throw new Error("bad_cancel_order_response");
    return result;
  }
  async function callCancelOrder(fetchFn, orderId) {
    if (typeof orderId !== "string" || !orderId)
      throw new Error("bad_cancel_order_response");
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        column: "membership-switch",
        method: "cancel_order",
        args: [orderId],
      }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    return validateCancel(j.result, orderId);
  }
  function renderOrders(orders, nowMs) {
    var now = typeof nowMs === "number" && isFinite(nowMs) ? nowMs : Date.now();
    if (!orders || !orders.length)
      return '<div class="row"><span>暂无订单</span></div>';
    return orders
      .map(function (o) {
        var label = FEATURE_ZH[o.sku] || FEATURE_ZH[o.feature_key] || "未知功能";
        // Pending past its TTL is stale until the admin expiry
        // sweep runs; never keep showing 待支付 for it. Cancel
        // stays offered (backend still accepts own pending).
        var stalePending =
          o.status === "pending" &&
          o.pending_expires_at &&
          Number(o.pending_expires_at) <= now;
        var status = stalePending
          ? "已到期"
          : STATUS_ZH[o.status] || "状态待确认";
        var extra =
          o.status === "pending" && o.pending_expires_at
            ? stalePending
              ? " · 已到期，等待系统过期处理"
              : " · 支付截止 " + fmtTime(o.pending_expires_at)
            : "";
        return (
          '<div class="row"><span>' +
          esc(label) +
          ' <span class="digest-note">订单号 ' +
          esc(o.order_id) +
          "</span></span><span>下单 " +
          esc(fmtTime(o.created_at)) +
          esc(extra) +
          ' <span class="badge ' +
          (o.status === "fulfilled" ? "lit" : "lock") +
          '">' +
          esc(status) +
          '</span> <span class="digest-note">价格待定</span>' +
          (o.status === "pending"
            ? ' <button type="button" class="btn" data-cancel-order="' +
              esc(o.order_id) +
              '">取消订单</button>'
            : "") +
          "</span></div>"
        );
      })
      .join("");
  }
  async function mount(el, msgEl, fetchFn, opts) {
    var f = fetchFn || fetch;
    var confirmFn =
      opts && typeof opts.confirm === "function"
        ? opts.confirm
        : typeof window !== "undefined" &&
            typeof window.confirm === "function"
          ? function (t) {
              return window.confirm(t);
            }
          : null;
    if (el && typeof el.addEventListener === "function" && !el.__cancelWired) {
      el.__cancelWired = true;
      el.addEventListener("click", async function (ev) {
        var btn =
          ev && ev.target && typeof ev.target.closest === "function"
            ? ev.target.closest("[data-cancel-order]")
            : null;
        if (!btn || btn.disabled) return;
        var orderId = btn.dataset && btn.dataset.cancelOrder;
        if (!orderId) return;
        // Misclick guard: cancelling is one-way, confirm first;
        // declining sends nothing and leaves the button live.
        if (confirmFn && !confirmFn("确定取消这笔待支付订单？")) return;
        btn.disabled = true;
        try {
          await callCancelOrder(f, orderId);
          if (msgEl) msgEl.textContent = "订单已取消";
          await mount(el, msgEl, f, opts);
          if (msgEl) msgEl.textContent = "订单已取消";
        } catch (e) {
          btn.disabled = false;
          if (msgEl)
            msgEl.textContent = "取消失败：" + zhError(e);
        }
      });
    }
    try {
      var r = await callMyOrders(f);
      el.innerHTML = renderOrders(r.orders);
      return r;
    } catch (e) {
      el.innerHTML =
        '<div class="row"><span>订单历史加载失败，请稍后重试</span></div>';
      if (msgEl) msgEl.textContent = "订单加载失败：" + zhError(e);
      return null;
    }
  }
  var api = {
    callMyOrders: callMyOrders,
    callCancelOrder: callCancelOrder,
    validateCancel: validateCancel,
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
