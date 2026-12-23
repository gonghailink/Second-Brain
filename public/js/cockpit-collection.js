// Cockpit collection panel client (采集栏目面板面).
// Catalogue through /cockpit/api/call collection/catalogue
// (session cookie, same origin; backend scopes to the session
// user's workspaces). Read face only — ignition stays commander
// order, this panel never triggers collection. Malformed
// payloads refused whole (fail-closed). No polling, no keys.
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
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
  function bad() {
    throw new Error("bad_collection_response");
  }
  function validateCatalogue(r) {
    if (
      !r ||
      !Array.isArray(r.sources) ||
      r.source_count !== r.sources.length ||
      r.ignition !== "commander_order_only" ||
      r.scope !== "session_workspaces" ||
      typeof r.total_entries !== "number"
    )
      bad();
    var sum = 0;
    for (var i = 0; i < r.sources.length; i++) {
      var s = r.sources[i];
      if (
        !s ||
        typeof s.source !== "string" ||
        !s.source ||
        typeof s.entries !== "number" ||
        !(s.entries >= 0) ||
        !(s.latest_at === null || typeof s.latest_at === "number")
      )
        bad();
      sum += s.entries;
    }
    if (sum !== r.total_entries) bad();
    return r;
  }
  async function callCatalogue(fetchFn) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "collection", method: "catalogue", args: [] }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    return validateCatalogue(j.result);
  }
  function renderCatalogue(r) {
    validateCatalogue(r);
    var rows = r.sources.length
      ? r.sources
          .map(function (s) {
            return (
              '<div class="row"><span>' +
              esc(s.source) +
              '</span><span><span class="digest-note">' +
              esc(s.entries) +
              " 条" +
              (s.latest_at
                ? " · 最新 " + esc(new Date(s.latest_at).toISOString().slice(0, 10))
                : "") +
              "</span></span></div>"
            );
          })
          .join("")
      : '<div class="row"><span>暂无采集源</span></div>';
    return (
      rows +
      '<p class="digest-note">共 ' +
      esc(r.source_count) +
      " 源 · " +
      esc(r.total_entries) +
      " 条 · 点火需指挥官令</p>"
    );
  }
  function validateSteady(r) {
    if (
      !r || r.ok !== true ||
      ["steady", "degraded", "not_steady", "no_sources"].indexOf(r.verdict) < 0 ||
      r.acceptance !== (r.verdict === "steady" ? "pass" : "fail") ||
      r.sellable !== 0 ||
      r.ignition !== "commander_order_only" ||
      r.scope !== "session_workspaces" ||
      !r.counts || typeof r.source_count !== "number"
    ) bad();
    var sum = r.counts.fresh + r.counts.stale + r.counts.overdue + r.counts.no_data;
    if (sum !== r.source_count) bad();
    return r;
  }
  function renderSteady(r) {
    validateSteady(r);
    var label = { steady: "稳跑", degraded: "降级", not_steady: "未稳跑", no_sources: "暂无采集源" }[r.verdict];
    return (
      '<div class="row"><span>采集稳跑验收</span><span>' + esc(label) +
      " · 新鲜 " + esc(r.counts.fresh) + " · 陈旧 " + esc(r.counts.stale) +
      " · 逾期 " + esc(r.counts.overdue) + " · 无数据 " + esc(r.counts.no_data) +
      " · 可售 0</span></div>"
    );
  }
  function validateCadence(r) {
    if (
      !r || r.ok !== true ||
      ["steady", "degraded", "not_steady", "no_sources"].indexOf(r.verdict) < 0 ||
      r.acceptance !== (r.verdict === "steady" ? "pass" : "fail") ||
      r.sellable !== 0 ||
      r.ignition !== "commander_order_only" ||
      r.scope !== "session_workspaces" ||
      r.basis !== "entry_day_proxy" ||
      typeof r.window_days !== "number" ||
      !r.counts || typeof r.source_count !== "number"
    ) bad();
    var sum = r.counts.steady + r.counts.degraded + r.counts.not_steady + r.counts.no_data;
    if (sum !== r.source_count) bad();
    return r;
  }
  function renderCadence(r) {
    validateCadence(r);
    var label = { steady: "节律稳", degraded: "节律降级", not_steady: "节律未稳", no_sources: "暂无采集源" }[r.verdict];
    return (
      '<div class="row"><span>采集节律核查</span><span>' + esc(label) +
      " · 近" + esc(r.window_days) + "天 · 稳 " + esc(r.counts.steady) +
      " · 降级 " + esc(r.counts.degraded) +
      " · 未稳 " + esc(r.counts.not_steady) +
      " · 无数据 " + esc(r.counts.no_data) +
      " · 条目日代理 · 可售 0</span></div>"
    );
  }

  function validateRhythm(r) {
    if (
      !r || r.ok !== true ||
      ["steady", "degraded", "not_steady", "no_sources"].indexOf(r.verdict) < 0 ||
      r.acceptance !== (r.verdict === "steady" ? "pass" : "fail") ||
      r.sellable !== 0 ||
      r.ignition !== "commander_order_only" ||
      r.scope !== "session_workspaces" ||
      r.basis !== "entry_day_proxy" ||
      !Array.isArray(r.mismatches) ||
      !r.counts || typeof r.source_count !== "number"
    ) bad();
    var sum = r.counts.pass + r.counts.degraded + r.counts.fail;
    if (sum !== r.source_count) bad();
    return r;
  }
  function renderRhythm(r) {
    validateRhythm(r);
    var label = { steady: "节律验收过", degraded: "节律验收降级", not_steady: "节律验收未过", no_sources: "暂无采集源" }[r.verdict];
    return (
      '<div class="row"><span>采集节律验收</span><span>' + esc(label) +
      " · 过 " + esc(r.counts.pass) +
      " · 降级 " + esc(r.counts.degraded) +
      " · 未过 " + esc(r.counts.fail) +
      " · 对不上 " + esc(r.mismatches.length) +
      " · 条目日代理 · 可售 0</span></div>"
    );
  }

  function validateFreshness(r) {
    if (
      !r || r.ok !== true ||
      ["fresh", "degraded", "not_fresh", "no_sources"].indexOf(r.verdict) < 0 ||
      r.acceptance !== (r.verdict === "fresh" ? "pass" : "fail") ||
      r.sellable !== 0 ||
      r.ignition !== "commander_order_only" ||
      r.scope !== "session_workspaces" ||
      r.basis !== "caller_cadence_or_daily_default" ||
      !Array.isArray(r.attention) || !Array.isArray(r.cadence_defaulted) ||
      !r.counts || typeof r.source_count !== "number"
    ) bad();
    var sum = r.counts.fresh + r.counts.grace + r.counts.stale + r.counts.overdue + r.counts.no_data;
    if (sum !== r.source_count) bad();
    return r;
  }
  function renderFreshness(r) {
    validateFreshness(r);
    var label = { fresh: "新鲜", degraded: "新鲜降级", not_fresh: "不新鲜", no_sources: "暂无采集源" }[r.verdict];
    return (
      '<div class="row"><span>数据新鲜度核查</span><span>' + esc(label) +
      " · 按源节律 · 新鲜 " + esc(r.counts.fresh) +
      " · 宽限 " + esc(r.counts.grace) +
      " · 陈旧 " + esc(r.counts.stale) +
      " · 逾期 " + esc(r.counts.overdue) +
      " · 无数据 " + esc(r.counts.no_data) +
      " · 需关注 " + esc(r.attention.length) +
      " · 可售 0</span></div>"
    );
  }

  function validateDataRhythm(r) {
    if (
      !r || r.ok !== true ||
      ["steady", "degraded", "not_steady", "no_sources"].indexOf(r.verdict) < 0 ||
      r.acceptance !== (r.verdict === "steady" ? "pass" : "fail") ||
      r.sellable !== 0 ||
      r.ignition !== "commander_order_only" ||
      r.scope !== "session_workspaces" ||
      r.basis !== "entry_day_proxy" ||
      typeof r.window_days !== "number" ||
      !Array.isArray(r.mismatches) || !Array.isArray(r.attention) ||
      !Array.isArray(r.cadence_defaulted) ||
      !r.counts || typeof r.source_count !== "number"
    ) bad();
    var sum = r.counts.pass + r.counts.degraded + r.counts.fail;
    if (sum !== r.source_count) bad();
    return r;
  }
  function renderDataRhythm(r) {
    validateDataRhythm(r);
    var label = { steady: "节律稳", degraded: "节律降级", not_steady: "节律未稳", no_sources: "暂无采集源" }[r.verdict];
    return (
      '<div class="row"><span>数据节律核查</span><span>' + esc(label) +
      " · 按源节律 · 近" + esc(r.window_days) + "天 · 过 " + esc(r.counts.pass) +
      " · 降级 " + esc(r.counts.degraded) +
      " · 未过 " + esc(r.counts.fail) +
      " · 对不上 " + esc(r.mismatches.length) +
      " · 条目日代理 · 可售 0</span></div>"
    );
  }
  async function callDataRhythm(fetchFn) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "collection", method: "data_rhythm", args: [{}] }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    return validateDataRhythm(j.result);
  }
  async function callFreshness(fetchFn) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "collection", method: "freshness_check", args: [{}] }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    return validateFreshness(j.result);
  }
  async function callRhythm(fetchFn) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "collection", method: "rhythm_acceptance", args: [] }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    return validateRhythm(j.result);
  }
  async function callCadence(fetchFn) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "collection", method: "run_cadence", args: [] }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    return validateCadence(j.result);
  }
  async function callSteady(fetchFn) {
    var res = await fetchFn("/cockpit/api/call", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "collection", method: "steady_acceptance", args: [] }),
    });
    var j = await res.json();
    if (!j.ok) throw new Error(j.reason || res.status);
    return validateSteady(j.result);
  }
  function mount(el, msgEl, fetchFn) {
    el.innerHTML =
      '<button type="button" id="cockpit-collection-go">查看采集目录</button>' +
      '<div id="cockpit-collection-result"></div>';
    var btn = el.querySelector("#cockpit-collection-go");
    if (!btn || !btn.addEventListener) return null;
    btn.addEventListener("click", async function () {
      var out = el.querySelector("#cockpit-collection-result");
      try {
        var cat = await callCatalogue(fetchFn || fetch);
        out.innerHTML = renderCatalogue(cat);
        var steadyHost = document.getElementById("cockpit-collection-steady");
        if (steadyHost) steadyHost.innerHTML = renderSteady(await callSteady(fetchFn || fetch));
        var cadenceHost = document.getElementById("cockpit-collection-cadence");
        if (cadenceHost) cadenceHost.innerHTML = renderCadence(await callCadence(fetchFn || fetch));
        var rhythmHost = document.getElementById("cockpit-collection-rhythm");
        if (rhythmHost) rhythmHost.innerHTML = renderRhythm(await callRhythm(fetchFn || fetch));
        var freshnessHost = document.getElementById("cockpit-collection-freshness");
        if (freshnessHost) freshnessHost.innerHTML = renderFreshness(await callFreshness(fetchFn || fetch));
        var dataRhythmHost = document.getElementById("cockpit-collection-data-rhythm");
        if (dataRhythmHost) dataRhythmHost.innerHTML = renderDataRhythm(await callDataRhythm(fetchFn || fetch));
        if (msgEl) msgEl.textContent = "";
      } catch (e) {
        out.innerHTML =
          '<div class="row"><span>采集目录读取失败，已拦截显示</span></div>';
        if (msgEl) msgEl.textContent = zhError(e);
      }
    });
    return el;
  }
  var api = {
    callCatalogue: callCatalogue,
    renderCatalogue: renderCatalogue,
    validateCatalogue: validateCatalogue,
    callSteady: callSteady,
    renderSteady: renderSteady,
    validateSteady: validateSteady,
    callCadence: callCadence,
    renderCadence: renderCadence,
    validateCadence: validateCadence,
    callRhythm: callRhythm,
    renderRhythm: renderRhythm,
    validateRhythm: validateRhythm,
    callFreshness: callFreshness,
    renderFreshness: renderFreshness,
    validateFreshness: validateFreshness,
    callDataRhythm: callDataRhythm,
    renderDataRhythm: renderDataRhythm,
    validateDataRhythm: validateDataRhythm,
    zhError: zhError, mount: mount,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") window.CockpitCollection = api;
  if (typeof document !== "undefined") {
    var host = document.getElementById("cockpit-collection");
    if (host) mount(host, document.getElementById("cockpit-collection-msg"));
  }
})();
