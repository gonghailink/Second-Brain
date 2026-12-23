// Left-column status client: agent metrics + knowledge
// mini map over hologram background. Renders backend
// payload only (cockpit_left_column); tampered counts
// rejected. price=null prototype, not deployed.
(function () {
  "use strict";
  function holoVar(name){try{return getComputedStyle(document.documentElement).getPropertyValue(name).trim();}catch(e){return "";}}
  function validLeftColumn(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) return false;
    if (!Array.isArray(r.metrics) || r.metrics.length !== 7) return false;
    for (var i = 0; i < r.metrics.length; i++) {
      var m = r.metrics[i];
      if (!m || typeof m.key !== "string" || typeof m.label_zh !== "string") return false;
      if (["live", "empty", "unavailable"].indexOf(m.data_state) < 0) return false;
      if (m.data_state === "unavailable") { if (m.value !== null) return false; }
      else if (!(typeof m.value === "number" && m.value >= 0 && isFinite(m.value))) return false;
    }
    var g = r.mini_graph;
    if (!g || !Array.isArray(g.nodes) || g.node_count !== g.nodes.length) return false;
    if (!Array.isArray(g.edges) || g.edge_count !== g.edges.length) return false;
    var ids = {};
    for (var j = 0; j < g.nodes.length; j++) {
      var n = g.nodes[j];
      if (!n || typeof n.id !== "string" || ids[n.id]) return false;
      if (!(n.x >= 0 && n.x <= 1 && n.y >= 0 && n.y <= 1 && n.r > 0)) return false;
      ids[n.id] = n;
    }
    for (var k = 0; k < g.edges.length; k++) {
      if (!ids[g.edges[k].from] || !ids[g.edges[k].to]) return false;
    }
    if (typeof r.empty !== "boolean" || typeof r.nebula_guide !== "boolean") return false;
    return true;
  }
  function render(el, r) {
    var html = '<div style="padding:14px;color:var(--holo-cyan-mist);font-family:inherit;box-sizing:border-box;min-width:0;max-width:100%;overflow:hidden">' +
      '<div style="letter-spacing:.18em;overflow-wrap:anywhere;font-size:12px;color:var(--holo-cyan-soft)">左栏状态</div>';
    r.metrics.forEach(function (m) {
      html += '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;margin-top:10px;min-width:0">' +
        '<span style="color:var(--holo-cyan-pale);flex:1 1 auto;min-width:0;overflow-wrap:anywhere">' + m.label_zh + '</span>' +
        '<strong style="color:var(--holo-ice);font-size:20px;flex:0 0 auto;font-variant-numeric:tabular-nums">' +
        (m.data_state === "unavailable" ? "未接通" : m.value) + '</strong></div>' +
        (m.data_state === "empty" ? '<div style="font-size:11px;color:var(--holo-indigo-pale)">暂无数据</div>' : "");
    });
    if (r.nebula_guide) {
      html += '<p style="color:var(--holo-indigo-pale);margin-top:14px">知识库还空着，星云等你点亮第一颗星。</p>';
    }
    html += '<canvas width="260" height="200" style="display:block;width:100%;max-width:100%;height:auto;aspect-ratio:13/10;margin-top:12px" aria-label="知识图谱小图"></canvas></div>';
    el.innerHTML = html;
    var canvas = el.querySelector("canvas");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    var byId = {};
    r.mini_graph.nodes.forEach(function (n) { byId[n.id] = n; });
    r.mini_graph.edges.forEach(function (e) {
      var a = byId[e.from], b = byId[e.to];
      ctx.strokeStyle = "rgba(103,232,249," + (0.2 + 0.5 * e.weight) + ")";
      ctx.beginPath();
      ctx.moveTo(a.x * 260, a.y * 200);
      ctx.lineTo(b.x * 260, b.y * 200);
      ctx.stroke();
    });
    r.mini_graph.nodes.forEach(function (n) {
      ctx.fillStyle = "rgba(165,243,252," + n.brightness + ")";
      ctx.shadowColor = holoVar("--holo-cyan");
      ctx.shadowBlur = 12 * n.brightness;
      ctx.beginPath();
      ctx.arc(n.x * 260, n.y * 200, n.r, 0, Math.PI * 2);
      ctx.fill();
    });
  }
  async function load() {
    var el = document.getElementById("cockpit-left-column");
    if (!el) return;
    try {
      var res = await fetch("/cockpit/api/call", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: "cockpit_left_column", args: [] }),
      });
      var result = await res.json();
      result = result && result.ok === true && "result" in result ? result.result : result;
      if (!res.ok || !validLeftColumn(result)) throw new Error("bad_left_column_response");
      render(el, result);
    } catch (e) {
      el.innerHTML = '<div style="padding:14px;box-sizing:border-box;color:var(--holo-cyan-mist)">左栏状态暂时读不到真数据。</div>';
    }
  }
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", load);
    else load();
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { validLeftColumn: validLeftColumn };
  }
})();
