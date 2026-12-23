// Cockpit data-sale panel client (数据栏目面板面).
// Catalogue + sellable gate through /cockpit/api/call data-sale/*
// (session cookie, same origin; backend scopes to the session
// user's workspaces). Sellable stays honestly 0 / pricing null —
// pricing and upload are reserved, this face never sells.
// Malformed payloads are refused whole (fail-closed). No polling,
// no keys.
(function () {
  "use strict";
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
  var BLOCKERS = {
    PRICING_NULL: "定价未定",
    NOT_UPLOADED: "未上架",
  };
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function bad() {
    throw new Error("bad_data_sale_response");
  }
  function validateCatalogue(r) {
    if (
      !r ||
      !Array.isArray(r.families) ||
      r.sellable !== 0 ||
      r.pricing !== null ||
      r.scope !== "session_workspaces" ||
      typeof r.total_entries !== "number"
    )
      bad();
    var sum = 0;
    for (var i = 0; i < r.families.length; i++) {
      var f = r.families[i];
      if (
        !f ||
        typeof f.source !== "string" ||
        !f.source ||
        typeof f.entries !== "number" ||
        !(f.entries >= 0) ||
        !(f.latest_at === null || typeof f.latest_at === "number")
      )
        bad();
      sum += f.entries;
    }
    if (sum !== r.total_entries) bad();
    return r;
  }
  function validateGate(r) {
    if (
      !r ||
      r.sellable !== false ||
      r.sellable_count !== 0 ||
      r.pricing !== null ||
      r.transactions !== 0 ||
      r.scope !== "session_workspaces" ||
      typeof r.families !== "number" ||
      !Array.isArray(r.blockers) ||
      !r.blockers.every(function (b) {
        return typeof b === "string" && b;
      })
    )
      bad();
    return r;
  }
  async function call(fetchFn, method, validate) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "data-sale", method: method, args: [] }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    return validate(j.result);
  }
  function callCatalogue(fetchFn) {
    return call(fetchFn, "catalogue", validateCatalogue);
  }
  function callGate(fetchFn) {
    return call(fetchFn, "sellable_gate", validateGate);
  }
  function renderCatalogue(r) {
    validateCatalogue(r);
    var rows = r.families.length
      ? r.families
          .map(function (f) {
            return (
              '<div class="row"><span>' +
              esc(f.source) +
              '</span><span><span class="digest-note">' +
              esc(f.entries) +
              " 条" +
              (f.latest_at
                ? " · 最新 " + esc(new Date(f.latest_at).toISOString().slice(0, 10))
                : "") +
              "</span></span></div>"
            );
          })
          .join("")
      : '<div class="row"><span>暂无数据族</span></div>';
    return (
      rows +
      '<p class="digest-note">共 ' +
      esc(r.total_entries) +
      " 条 · 暂未开放售卖 · 价格待定</p>"
    );
  }
  function renderGate(r) {
    validateGate(r);
    var blockers = r.blockers
      .map(function (b) {
        return BLOCKERS[b] || b;
      })
      .join(" · ");
    return (
      '<div class="row"><span>售卖闸</span><span><span class="badge lock">未开放</span> ' +
      '<span class="digest-note">可售 0 · 交易 0' +
      (blockers ? " · " + esc(blockers) : "") +
      "</span></span></div>"
    );
  }
  function mount(el, msgEl, fetchFn) {
    el.innerHTML =
      '<button type="button" id="cockpit-data-sale-go">查看数据目录</button>' +
      '<div id="cockpit-data-sale-result"></div>';
    var btn = el.querySelector("#cockpit-data-sale-go");
    if (!btn || !btn.addEventListener) return null;
    btn.addEventListener("click", async function () {
      var out = el.querySelector("#cockpit-data-sale-result");
      try {
        var cat = await callCatalogue(fetchFn || fetch);
        var gate = await callGate(fetchFn || fetch);
        out.innerHTML = renderCatalogue(cat) + renderGate(gate);
        if (msgEl) msgEl.textContent = "";
      } catch (e) {
        out.innerHTML =
          '<div class="row"><span>数据目录读取失败，已拦截显示</span></div>';
        if (msgEl) msgEl.textContent = zhError(e);
      }
    });
    return el;
  }
  var api = {
    callCatalogue: callCatalogue,
    callGate: callGate,
    renderCatalogue: renderCatalogue,
    renderGate: renderGate,
    validateCatalogue: validateCatalogue,
    validateGate: validateGate,
    zhError: zhError, mount: mount,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CockpitDataSale = api;
  if (typeof document !== "undefined") {
    var host = document.getElementById("cockpit-data-sale");
    if (host) mount(host, document.getElementById("cockpit-data-sale-msg"));
  }
})();
