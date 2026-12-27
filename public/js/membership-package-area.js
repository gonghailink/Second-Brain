// Cockpit membership package area client (套餐区前端接后端).
// Reads the mother-internal package_area face through the cockpit UI
// call line (session cookie, same origin); renders single-feature
// cards only. price=null / purchasable=false cards show 价格待定 and
// the order button is intercepted client-side with the backend block
// message — no request is sent, and the backend intent face refuses
// the same way if bypassed. Admin cards render 已开通 (direct-through).
(function () {
  "use strict";
  var FEATURE_ZH = {
    chart_basic: "基础线图",
    brain_navigate: "大脑导航",
    matrix_social: "矩阵社交群聊（付费）",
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
  // User-facing errors stay zh (对齐订单历史): internal codes /
  // network english never leak raw; backend zh reason passes
  // through with any code tokens stripped (mixed "CODE 中文"
  // shows the zh part only). Fail-closed semantics unchanged.
  function zhText(m, fallback) {
    var s = String(m == null ? "" : m)
      .replace(/\bbad_[a-z0-9_]+\b/g, " ")
      .replace(/\b[A-Z][A-Z0-9_]{2,}\b/g, " ")
      .replace(/fail-closed/gi, " ")
      .replace(/\s+/g, " ")
      .replace(/^[\s:：,，;；-]+|[\s:：,，;；-]+$/g, "")
      .trim();
    if (/[\u4e00-\u9fff]/.test(s)) return s.slice(0, 120);
    return fallback;
  }
  function zhError(e) {
    var m = e && e.message ? String(e.message) : "";
    if (
      m === "bad_packages" ||
      m === "bad_package_row" ||
      m === "bad_price"
    )
      return "套餐数据异常，已拦截显示，请稍后重试";
    return zhText(m, "网络或服务异常，请稍后重试");
  }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  async function callPackageArea(fetchFn) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        column: "membership-switch",
        method: "package_area",
        args: [],
      }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    return j.result;
  }
  // Membership overview header: honest counts from the same
  // package_area payload; bad payload (non-array / price not null /
  // missing sku) throws so mount fail-closes, never fake counts.
  function renderOverview(packages) {
    if (!Array.isArray(packages)) throw new Error("bad_packages");
    var owned = 0, pending = 0;
    packages.forEach(function (p) {
      if (!p || typeof p.sku !== "string" || !p.sku) throw new Error("bad_package_row");
      if (p.price !== null && p.price !== undefined) throw new Error("bad_price");
      if (p.owned) owned++;
      if (p.has_pending) pending++;
    });
    return (
      '<div class="row"><span>会员总览：已开通 ' + owned + "/" + packages.length +
      " · 待支付 " + pending + " · 价格待定</span></div>"
    );
  }
  function renderPackages(packages) {
    if (!packages || !packages.length)
      return '<div class="row"><span>暂无可售行</span></div>';
    return packages
      .map(function (p) {
        var label =
          (FEATURE_ZH[p.sku] || "未知功能") +
          (p.kind === "bundle"
            ? "（套餐：" +
              (p.members || [])
                .map(function (m) {
                  return FEATURE_ZH[m] || "未知功能";
                })
                .join("+") +
              "）"
            : "");
        var badge = p.owned
          ? "已开通"
          : p.kind === "bundle" && !p.purchasable
            ? "套餐暂未开放"
            : p.purchasable
              ? "可购买"
              : "价格待定";
        var btn = p.owned
          ? "已开通"
          : p.has_pending
            ? "已有待支付订单"
            : p.kind === "bundle" && !p.purchasable
              ? "暂未开放"
              : p.purchasable
                ? "下单"
                : "价格待定";
        return (
          '<div class="row"><span>' +
          esc(label) +
          '</span><span><span class="badge ' +
          (p.owned ? "lit" : "lock") +
          '">' +
          badge +
          '</span><button data-sku="' +
          esc(p.sku) +
          '" data-purchasable="' +
          !!p.purchasable +
          '" data-owned="' +
          !!p.owned +
          '" data-pending="' +
          !!p.has_pending +
          '" data-block-message="' +
          esc(p.order_block_message || "") +
          '">' +
          btn +
          "</button></span></div>"
        );
      })
      .join("");
  }
  // Order gate (frontend face): owned / pending / not purchasable are
  // intercepted with the backend message, nothing is sent.
  function orderGate(btn) {
    if (btn.dataset.owned === "true")
      return { send: false, message: "已开通，无需重复下单" };
    if (btn.dataset.pending === "true")
      return { send: false, message: "已有待支付订单，不重复下单" };
    if (btn.dataset.purchasable !== "true")
      return {
        send: false,
        message: zhText(
          btn.dataset.blockMessage,
          "价格待定，暂不可下单",
        ),
      };
    return { send: true, message: "" };
  }
  async function mount(el, msgEl, fetchFn) {
    try {
      var pkg = await callPackageArea(fetchFn || fetch);
      el.innerHTML = renderOverview(pkg.packages) + renderPackages(pkg.packages);
      el.querySelectorAll("button[data-sku]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var gate = orderGate(btn);
          if (!gate.send) {
            if (typeof window !== "undefined" && window.CockpitSounds)
              window.CockpitSounds.play("error");
            if (msgEl) msgEl.textContent = gate.message;
          }
        });
      });
      return pkg;
    } catch (e) {
      el.innerHTML =
        '<div class="row"><span>套餐区加载失败，已拦截显示</span></div>';
      if (typeof window !== "undefined" && window.CockpitSounds)
        window.CockpitSounds.play("error");
      if (msgEl) msgEl.textContent = zhError(e);
      return null;
    }
  }
  var api = {
    callPackageArea: callPackageArea,
    renderPackages: renderPackages,
    renderOverview: renderOverview,
    orderGate: orderGate,
    mount: mount,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.MembershipPackageArea = api;
  // DOM wiring: auto-mount the package cards on the cockpit page host
  // (same pattern as chart-switch-client). Explicit host only; no
  // polling. Order clicks stay gated client-side (price=null).
  if (typeof document !== "undefined") {
    var host = document.getElementById("cockpit-membership-packages");
    if (host)
      mount(host, document.getElementById("cockpit-membership-packages-msg"));
  }
})();
