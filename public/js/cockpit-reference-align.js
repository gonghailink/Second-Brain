// Reference-align client: mounts the computer reference
// image chrome inside the single face — top-center title +
// search pill, cyan-left / purple-right constellation wings
// feeding the central glowing brain, left/right in-face
// glass panel anchors. Backend config only
// (cockpit_reference_align); tampered payloads rejected
// whole. No fake search results. price=null, not deployed.
(function () {
  "use strict";
  function validAlign(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) return false;
    if (r.layer_name !== "reference_align" || r.target_id !== "cockpit-control-room") return false;
    if (r.mode !== "single_face" || r.side_columns !== 0) return false;
    if (!r.screen || r.screen.one_face !== true || r.screen.solid_border !== false) return false;
    if (!r.title || r.title.anchor !== "top_center" || !r.title.text_en) return false;
    if (r.title.always_visible !== true || r.search.always_visible !== true) return false;
    if (!r.search || r.search.pill !== true || r.search.fake_results !== false) return false;
    if (!r.center_brain || r.center_brain.earth !== false) return false;
    if (!r.constellation || r.constellation.edges_into_brain !== true) return false;
    if (!(r.constellation.left.nodes >= 10) || !(r.constellation.right.nodes >= 10)) return false;
    if (r.constellation.left.color === r.constellation.right.color) return false;
    if (!Array.isArray(r.left_panels) || r.left_panels.length !== 2) return false;
    if (!Array.isArray(r.right_panels) || r.right_panels.length !== 2) return false;
    if (!r.background || r.background.monochrome !== false) return false;
    if (!Array.isArray(r.background.palette) || r.background.palette.length < 4) return false;
    if (!r.panel_style || r.panel_style.glass !== true || r.panel_style.solid_fill !== false) return false;
    if (!r.glass_panels || r.glass_panels.always_visible !== true ||
        r.glass_panels.real_data !== true || r.glass_panels.fake_data !== false) return false;
    if (r.left_panels.some(function (p) { return p.data_source !== "cockpit_left_column"; })) return false;
    if (r.right_panels.some(function (p) { return p.data_source !== "cockpit_right_market"; })) return false;
    return Array.isArray(r.external_assets) && r.external_assets.length === 0;
  }
  // Deterministic node field per wing (same seed, same sky).
  function wingNodes(seed, count, side) {
    var s = seed + (side === "left" ? 11 : 97), out = [];
    function rnd() { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; }
    for (var i = 0; i < count; i++) {
      var t = rnd();
      out.push({
        x: side === "left" ? 0.04 + t * 0.34 : 0.62 + t * 0.34,
        y: 0.2 + rnd() * 0.62, r: 1 + rnd() * 2.6, tw: rnd() * 6.28,
      });
    }
    return out;
  }
  function mount(doc, cfg) {
    if (!validAlign(cfg)) return null;
    var room = doc.getElementById(cfg.target_id);
    if (!room || room.querySelector("[data-cockpit-reference-align]")) return null;
    if (getComputedStyle(room).position === "static") room.style.position = "relative";
    room.style.borderRadius = cfg.screen.corner_radius_px + "px";
    var wrap = doc.createElement("div");
    wrap.setAttribute("data-cockpit-reference-align", cfg.density);
    wrap.style.cssText = "position:absolute;inset:0;pointer-events:none;z-index:3";
    // Constellation wings canvas under the chrome.
    var canvas = doc.createElement("canvas");
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
    wrap.appendChild(canvas);
    // Top-center title + search pill (reference chrome).
    var head = doc.createElement("div");
    head.setAttribute("data-cockpit-title-search", "top_center_always_visible");
    head.style.cssText = "position:absolute;top:14px;left:50%;transform:translateX(-50%);" +
      "text-align:center;pointer-events:auto;width:min(520px,72%);z-index:5";
    var title = doc.createElement("div");
    title.setAttribute("data-cockpit-title", cfg.title.text_en);
    title.textContent = cfg.title.text_en;
    title.style.cssText = "color:#e0f2fe;font-size:20px;letter-spacing:.14em;" +
      "text-shadow:0 0 14px " + cfg.screen.frame_glow;
    var pill = doc.createElement("div");
    pill.style.cssText = "margin-top:10px;display:flex;align-items:center;gap:8px;" +
      "border:1px solid " + cfg.panel_style.border_color + ";border-radius:999px;" +
      "padding:0 16px;min-height:44px;background:rgba(2,12,24,.55);backdrop-filter:blur(8px)";
    var input = doc.createElement("input");
    input.type = "search"; input.placeholder = cfg.search.placeholder_en;
    input.setAttribute("aria-label", cfg.search.placeholder_en);
    input.style.cssText = "flex:1;background:transparent;border:0;outline:0;color:#e0f2fe;" +
      "font-size:13px;letter-spacing:.08em;min-height:44px";
    var predictive = doc.createElement("div");
    predictive.style.cssText = "display:none;margin-top:6px;text-align:left;" +
      "border:1px solid " + cfg.panel_style.border_color + ";border-radius:10px;" +
      "padding:10px 14px;background:rgba(2,12,24,.6);color:#bae6fd;font-size:12px";
    predictive.textContent = cfg.search.predictive_label_en;
    // Real search: debounced call to cockpit_knowledge_search
    // (own knowledge entries, ranked title>tag>body). Results
    // render in the predictive box; click opens that entry
    // (same knowledge-star-open as touching its star). No
    // fake results: no-hit / failure are named honest states.
    var searchTimer = 0, searchSeq = 0;
    function renderSearch(res, q) {
      predictive.textContent = "";
      var head2 = doc.createElement("div");
      head2.textContent = cfg.search.predictive_label_en;
      head2.style.cssText = "opacity:.75;letter-spacing:.1em;margin-bottom:4px";
      predictive.appendChild(head2);
      if (!res || res.ok !== true) {
        var fail = doc.createElement("div");
        fail.textContent = "Search unavailable — try again";
        predictive.appendChild(fail); return;
      }
      if (!res.results || !res.results.length) {
        var none = doc.createElement("div");
        none.textContent = res.hint_en || "No knowledge matched";
        predictive.appendChild(none); return;
      }
      res.results.forEach(function (r) {
        var row = doc.createElement("button");
        row.type = "button";
        row.style.cssText = "display:block;width:100%;text-align:left;background:transparent;" +
          "border:0;border-top:1px solid rgba(103,232,249,.18);color:#e0f2fe;cursor:pointer;" +
          "padding:8px 2px;min-height:44px;font-size:12px";
        var t = doc.createElement("div"); t.textContent = r.title;
        t.style.cssText = "font-size:13px;color:#f0fdff";
        var sn = doc.createElement("div"); sn.textContent = r.snippet || "";
        sn.style.cssText = "opacity:.75;margin-top:2px";
        row.appendChild(t); row.appendChild(sn);
        row.addEventListener("click", function () {
          room.dispatchEvent(new CustomEvent("knowledge-star-open",
            { detail: { entry_id: r.entry_id, title: r.title } }));
        });
        predictive.appendChild(row);
      });
    }
    input.addEventListener("input", function () {
      var q = input.value.trim();
      predictive.style.display = q ? "block" : "none";
      room.dispatchEvent(new CustomEvent("cockpit-knowledge-search", { detail: { query: q } }));
      if (!q) return;
      var seq = ++searchSeq;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () {
        if (typeof window.cockpitCall !== "function") { renderSearch(null, q); return; }
        window.cockpitCall("cockpit_knowledge_search", [q]).then(function (res) {
          if (seq === searchSeq) renderSearch(res, q);
        }).catch(function () { if (seq === searchSeq) renderSearch(null, q); });
      }, 250);
    });
    pill.appendChild(input);
    head.appendChild(title); head.appendChild(pill); head.appendChild(predictive);
    wrap.appendChild(head);
    // Left/right glass panels with REAL data in-frame
    // （指标市场入镜）: metrics/graph from
    // cockpit_left_column, districts/stores from
    // cockpit_right_market. Always visible; unavailable
    // or empty states named, never fake numbers.
    function callData(method) {
      if (typeof window !== "undefined" && typeof window.cockpitCall === "function")
        return window.cockpitCall(method, []);
      return fetch("/cockpit/api/call", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch", method: method, args: [] }),
      }).then(function (r) { return r.json(); });
    }
    function glassPanel(panel, side) {
      var el = doc.createElement("section");
      el.setAttribute("data-glass-panel", panel.id);
      el.setAttribute("data-panel-anchor", panel.id);
      el.setAttribute("aria-label", panel.header_en);
      el.style.cssText = "border:1px solid " + cfg.panel_style.border_color +
        ";border-radius:" + cfg.panel_style.corner_radius_px + "px;" +
        "background:rgba(2,12,24,.52);backdrop-filter:blur(10px);padding:10px 12px;" +
        "color:#e0f2fe;pointer-events:auto;box-shadow:0 0 18px rgba(34,211,238,.18) inset";
      var head3 = doc.createElement("div");
      head3.textContent = panel.header_en;
      head3.style.cssText = "font-size:10px;letter-spacing:.16em;color:" +
        (side === "left" ? "#67e8f9" : "#e9d5ff") + ";margin-bottom:8px";
      el.appendChild(head3);
      var body = doc.createElement("div");
      body.setAttribute("data-glass-body", panel.id);
      body.textContent = cfg.glass_panels.unavailable_label_en;
      body.style.cssText = "font-size:12px;opacity:.85";
      el.appendChild(body);
      return el;
    }
    function row(label, value) {
      var d = doc.createElement("div");
      d.style.cssText = "display:flex;justify-content:space-between;gap:8px;padding:3px 0";
      var a = doc.createElement("span"); a.textContent = label; a.style.opacity = ".8";
      var b = doc.createElement("strong"); b.textContent = String(value);
      b.style.cssText = "font-variant-numeric:tabular-nums;color:#f0fdff";
      d.appendChild(a); d.appendChild(b); return d;
    }
    function fill(body, rows) {
      body.textContent = ""; body.style.opacity = "1";
      if (!rows.length) { body.textContent = cfg.glass_panels.empty_label_en; return; }
      rows.forEach(function (r) { body.appendChild(row(r[0], r[1])); });
    }
    var narrow = cfg.viewport_width < 768;
    var bodies = {};
    function sideColumn(panels, side) {
      var col = doc.createElement("div");
      col.setAttribute("data-glass-column", side);
      col.style.cssText = narrow
        ? "position:absolute;bottom:76px;" + side + ":8px;width:46%;display:flex;" +
          "flex-direction:column;gap:8px;max-height:36%;overflow:auto;pointer-events:none"
        : "position:absolute;top:118px;bottom:76px;" + side + ":14px;width:" +
          cfg.glass_panels.width_px + "px;display:flex;flex-direction:column;" +
          "justify-content:space-between;gap:12px;pointer-events:none";
      panels.forEach(function (panel) {
        var el = glassPanel(panel, side);
        bodies[panel.id] = el.querySelector("[data-glass-body]");
        col.appendChild(el);
      });
      wrap.appendChild(col);
    }
    sideColumn(cfg.left_panels, "left");
    sideColumn(cfg.right_panels, "right");
    function metricVal(left, key) {
      if (key === "mini_nodes") return left.mini_graph.node_count;
      if (key === "mini_edges") return left.mini_graph.edge_count;
      var m = (left.metrics || []).filter(function (x) { return x.key === key; })[0];
      if (!m) return cfg.glass_panels.unavailable_label_en;
      return m.data_state === "unavailable" ? cfg.glass_panels.unavailable_label_en : m.value;
    }
    callData("cockpit_left_column").then(function (left) {
      if (!left || left.ok !== true || left.price !== null || !left.mini_graph) return;
      cfg.left_panels.forEach(function (panel) {
        fill(bodies[panel.id], panel.rows_en.map(function (label, i) {
          return [label, metricVal(left, panel.metric_keys[i])];
        }));
      });
    }).catch(function () { /* named unavailable stays */ });
    callData("cockpit_right_market").then(function (mkt) {
      if (!mkt || mkt.ok !== true || mkt.price !== null || !Array.isArray(mkt.zones)) return;
      var districts = mkt.zones.map(function (z) {
        return [z.label_zh, mkt.state === "not_connected" ? cfg.glass_panels.unavailable_label_en : "Open"];
      });
      fill(bodies.marketplace_districts, districts);
      fill(bodies.virtual_stores, [
        ["My Stores", mkt.shop_count], ["My Ads", mkt.ad_count],
        ["Open Shop", mkt.can_open_shop ? "Enabled" : "Locked"],
        ["Place Ad", mkt.can_place_ad ? "Enabled" : "Locked"],
      ]);
    }).catch(function () { /* named unavailable stays */ });
    room.appendChild(wrap);
    var ctx = canvas.getContext("2d");
    var left = wingNodes(cfg.constellation.deterministic_seed, cfg.constellation.left.nodes, "left");
    var right = wingNodes(cfg.constellation.deterministic_seed, cfg.constellation.right.nodes, "right");
    var raf = 0;
    function draw(now) {
      var w = room.clientWidth, h = room.clientHeight;
      if (!w || !h) { raf = requestAnimationFrame(draw); return; }
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      ctx.clearRect(0, 0, w, h);
      var cx = cfg.center_brain.x * w, cy = cfg.center_brain.y * h;
      function wing(nodes, color, accent) {
        nodes.forEach(function (n, i) {
          var x = n.x * w, y = n.y * h;
          ctx.strokeStyle = color; ctx.globalAlpha = 0.22;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(cx, cy); ctx.stroke();
          var near = nodes[(i + 1) % nodes.length];
          ctx.globalAlpha = 0.14;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(near.x * w, near.y * h); ctx.stroke();
          var tw = cfg.motion_enabled ? 0.65 + 0.35 * Math.sin(now / 700 + n.tw) : 1;
          ctx.globalAlpha = tw; ctx.fillStyle = accent && i % 4 === 0 ? accent : color;
          ctx.shadowColor = color; ctx.shadowBlur = 8;
          ctx.beginPath(); ctx.arc(x, y, n.r, 0, 6.29); ctx.fill();
          ctx.shadowBlur = 0;
        });
      }
      wing(left, cfg.constellation.left.color, null);
      wing(right, cfg.constellation.right.color, cfg.constellation.right.accent);
      ctx.globalAlpha = 1;
      if (cfg.motion_enabled && !doc.hidden) raf = requestAnimationFrame(draw);
    }
    raf = requestAnimationFrame(draw);
    doc.addEventListener("visibilitychange", function () {
      if (!doc.hidden && cfg.motion_enabled) { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); }
    });
    return wrap;
  }

  // 标题搜索入镜兜底：取数失败/401/载荷无效时本地常显
  // Knowledge Brain AI 顶中标题+搜索胶囊（镜像核默认），
  // 玻璃栏目明名不可用，绝不假数据、绝不静默消失。
  function fallbackCfg(reduced, width) {
    var narrow = width < 768;
    function panel(id, header, rows, keys, src, anchor) {
      return { id: id, header_en: header, rows_en: rows, metric_keys: keys,
        data_source: src, anchor: narrow ? "stacked" : anchor };
    }
    return {
      ok: true, price: null, purchasable: false, degraded: true,
      layer_name: "reference_align", target_id: "cockpit-control-room",
      mode: "single_face", side_columns: 0, density: "luxury",
      viewport_width: width, motion_enabled: !reduced,
      screen: { one_face: true, corner_radius_px: 22, frame_glow: "#22d3ee",
        frame_width_px: 1, solid_border: false, solid_fill: false },
      title: { text_en: "Knowledge Brain AI", anchor: "top_center", always_visible: true },
      search: { anchor: "top_center_below_title", pill: true,
        placeholder_en: "SEARCH THE KNOWLEDGE BRAIN...", predictive_box: true,
        predictive_label_en: "Predictive results", fake_results: false,
        always_visible: true },
      center_brain: { x: 0.5, y: 0.54, profile: "side", earth: false,
        glow: "#22d3ee", particle_model: "glow_brain_core" },
      constellation: {
        left: { color: "#22d3ee", nodes: 46, anchor: "left_wing" },
        right: { color: "#c084fc", accent: "#f472b6", nodes: 46, anchor: "right_wing" },
        edges_into_brain: true, deterministic_seed: 20261223 },
      left_panels: [
        panel("agent_metrics", "ACTIVE AI AGENT METRICS",
          ["Knowledge Nodes", "Knowledge Links", "New (24h)", "Data Sources"],
          ["knowledge_nodes", "knowledge_links", "fresh_24h", "sources"],
          "cockpit_left_column", "left_top"),
        panel("graph_connections", "KNOWLEDGE GRAPH CONNECTIONS",
          ["Graph Nodes", "Graph Edges", "Skills Registered", "Work Orders"],
          ["mini_nodes", "mini_edges", "skills_registered", "erp_open_signals"],
          "cockpit_left_column", "left_bottom")],
      right_panels: [
        panel("marketplace_districts", "VIRTUAL MARKETPLACE DISTRICTS",
          ["Central Plaza", "Tech Hub", "Creator Zone"], [],
          "cockpit_right_market", "right_top"),
        panel("virtual_stores", "AI VIRTUAL STORES",
          ["My Stores", "My Ads", "Open Shop", "Place Ad"], [],
          "cockpit_right_market", "right_bottom")],
      panel_style: { glass: true, border_color: "#22d3ee", border_width_px: 1,
        corner_radius_px: 10, header_caps: true, solid_fill: false },
      background: { hologram: true, monochrome: false,
        palette: ["#22d3ee", "#818cf8", "#c084fc", "#f472b6", "#fbbf24", "#34d399"],
        solid_fill: false },
      glass_panels: { always_visible: true, real_data: true, fake_data: false,
        width_px: narrow ? 0 : 232, narrow_mode: "stacked_compact",
        unavailable_label_en: "Live data unavailable", empty_label_en: "No data yet",
        sources: ["cockpit_left_column", "cockpit_right_market"] },
      external_assets: [],
    };
  }
  function load() {
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch", method: "cockpit_reference_align",
        args: ["luxury", true, !!reduced, window.innerWidth || 1440] }),
    }).then(function (r) { return r.json(); })
      .then(function (cfg) {
        if (!mount(document, cfg))
          mount(document, fallbackCfg(!!reduced, window.innerWidth || 1440));
      })
      .catch(function () {
        mount(document, fallbackCfg(!!reduced, window.innerWidth || 1440));
      });
  }
  if (typeof window !== "undefined" && typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", load);
    else load();
  }
  if (typeof module !== "undefined") module.exports = { validAlign: validAlign, mount: mount, wingNodes: wingNodes, fallbackCfg: fallbackCfg };
})();
