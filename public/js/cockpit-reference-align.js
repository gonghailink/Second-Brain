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
    head.style.cssText = "position:absolute;top:14px;left:50%;transform:translateX(-50%);" +
      "text-align:center;pointer-events:auto;width:min(520px,72%)";
    var title = doc.createElement("div");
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
    input.addEventListener("input", function () {
      var q = input.value.trim();
      predictive.style.display = q ? "block" : "none";
      // Real search hook; empty box until results return.
      room.dispatchEvent(new CustomEvent("cockpit-knowledge-search", { detail: { query: q } }));
    });
    pill.appendChild(input);
    head.appendChild(title); head.appendChild(pill); head.appendChild(predictive);
    wrap.appendChild(head);
    // Left/right glass panel anchors: existing button panels
    // get reference placement + glass style inside the face.
    function anchorPanels(panels, side) {
      panels.forEach(function (p, i) {
        var el = doc.querySelector("[data-panel-anchor='" + p.id + "']");
        if (!el) return;
        el.style.position = "absolute";
        el.style[side] = "14px";
        el.style[i === 0 ? "top" : "bottom"] = i === 0 ? "64px" : "64px";
        el.style.border = "1px solid " + cfg.panel_style.border_color;
        el.style.borderRadius = cfg.panel_style.corner_radius_px + "px";
        el.style.backdropFilter = "blur(10px)";
        el.style.pointerEvents = "auto";
      });
    }
    anchorPanels(cfg.left_panels, "left");
    anchorPanels(cfg.right_panels, "right");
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
  function load() {
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch", method: "cockpit_reference_align",
        args: ["luxury", true, !!reduced, window.innerWidth || 1440] }),
    }).then(function (r) { return r.json(); })
      .then(function (cfg) { mount(document, cfg); })
      .catch(function () { /* no chrome beats fake hologram */ });
  }
  if (typeof window !== "undefined" && typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", load);
    else load();
  }
  if (typeof module !== "undefined") module.exports = { validAlign: validAlign, mount: mount, wingNodes: wingNodes };
})();
