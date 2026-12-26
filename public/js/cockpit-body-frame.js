// Body frame layer 2 client: cyan circuit light-vein SVG
// overlay mounted INSIDE #cockpit-control-room above the
// backdrop and three columns (奢侈层入本体第二层). Renders
// backend config only (cockpit_body_frame); tampered
// payloads rejected whole. pointer-events none, never
// blocks touch; pulses pause when hidden, reduced-motion
// static. price=null prototype, not deployed.
(function () {
  "use strict";
  function holoVar(name){try{return getComputedStyle(document.documentElement).getPropertyValue(name).trim();}catch(e){return "";}}
  function inBox(p) { return p && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1; }
  function validBodyFrame(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) return false;
    if (r.layer !== 2 || r.target_id !== "cockpit-control-room") return false;
    if (r.pointer_events !== "none" || r.solid_fill !== false || r.solid_border !== false) return false;
    if (!(r.z_index === 0 && r.z_index < r.column_z_index && r.backdrop_z_index === 0)) return false; // border bottom layer
    if (!Array.isArray(r.traces) || r.trace_count !== r.traces.length || r.trace_count <= 0) return false;
    if (!Array.isArray(r.corners) || r.corners.length !== 4) return false;
    if (!Array.isArray(r.column_ids) || r.column_ids.length !== 3) return false;
    if (typeof r.motion_enabled !== "boolean" || !(r.pulse_ms > 0)) return false;
    if (r.via_count !== r.traces.reduce(function (n, t) {
      return n + (t && t.vias ? t.vias.length : 0); }, 0)) return false;
    if (!r.prominence || r.prominence.brain_first !== true ||
        r.prominence.trace_alpha_cap > 0.42 || r.prominence.glow_px > 3) return false;
    return r.traces.every(function (t) {
      return t && Array.isArray(t.points) && t.points.length >= 3 &&
        t.points.every(inBox) && Array.isArray(t.vias) && t.vias.every(inBox) &&
        t.width > 0 && t.width <= 1.4 && t.alpha > 0 && t.alpha <= 0.42;
    });
  }
  var NS = "http://www.w3.org/2000/svg";
  function el(name, attrs) {
    var n = typeof document.createElementNS === "function"
      ? document.createElementNS(NS, name) : document.createElement(name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }
  function mount(doc, cfg) {
    if (!validBodyFrame(cfg)) return null;
    var wrap = doc.getElementById(cfg.target_id);
    if (!wrap) return null;
    if (getComputedStyle(wrap).position === "static") wrap.style.position = "relative";
    var old = wrap.querySelector(":scope > svg.cockpit-body-frame");
    if (old) old.remove();
    var svg = el("svg", { "class": "cockpit-body-frame", "aria-hidden": "true",
      viewBox: "0 0 1000 1000", preserveAspectRatio: "none" });
    svg.style.cssText = "position:absolute;inset:0;width:100%;height:100%;" +
      "pointer-events:none;filter:" + cfg.glow + ";z-index:" + cfg.z_index +
      ";border-radius:inherit";
    var inset = cfg.frame_inset * 1000;
    svg.appendChild(el("rect", { x: inset, y: inset, width: 1000 - inset * 2,
      height: 1000 - inset * 2, rx: 26, fill: "none", stroke: cfg.rail,
      "stroke-width": 1.2 }));
    var pulses = [];
    cfg.traces.forEach(function (t) {
      var d = t.points.map(function (p, i) {
        return (i ? "L" : "M") + (p.x * 1000).toFixed(1) + " " + (p.y * 1000).toFixed(1);
      }).join(" ");
      var path = el("path", { d: d, fill: "none", stroke: t.tint,
        "stroke-width": t.width, opacity: t.alpha, "stroke-linejoin": "round" });
      svg.appendChild(path);
      pulses.push({ path: path, phase: t.pulse_phase || 0, base: t.alpha });
      t.vias.forEach(function (v) {
        svg.appendChild(el("circle", { cx: v.x * 1000, cy: v.y * 1000, r: 2.3,
          fill: holoVar("--holo-teal-dark"), stroke: t.tint, "stroke-width": 1, opacity: t.alpha }));
      });
    });
    cfg.corners.forEach(function (c) {
      var x = c.x * 1000, y = c.y * 1000, arm = c.arm * 1000;
      svg.appendChild(el("path", { fill: "none", stroke: holoVar("--holo-cyan-pale"),
        "stroke-width": 2.1, opacity: cfg.prominence.corner_alpha, "stroke-linecap": "round",
        d: "M" + (x + c.dx * arm) + " " + y + " L" + x + " " + y +
           " L" + x + " " + (y + c.dy * arm) }));
    });
    wrap.appendChild(svg);
    var raf = 0;
    function frame(now) {
      pulses.forEach(function (p) {
        var wave = 0.45 + 0.35 * Math.sin((now / cfg.pulse_ms + p.phase) * 6.2832);
        p.path.setAttribute("opacity", (p.base * wave).toFixed(3));
      });
      if (cfg.motion_enabled && !doc.hidden) raf = requestAnimationFrame(frame);
    }
    if (cfg.motion_enabled) frame(performance.now());
    doc.addEventListener("visibilitychange", function () {
      if (!doc.hidden && cfg.motion_enabled) { cancelAnimationFrame(raf); frame(performance.now()); }
    });
    wrap.setAttribute("data-body-frame", cfg.density);
    return svg;
  }
  async function load(doc) {
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var res = await fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch", method: "cockpit_body_frame",
        args: ["luxury", true, reduced] }),
    });
    var cfg = await res.json();
    cfg = cfg && cfg.ok === true && "result" in cfg ? cfg.result : cfg;
    if (!validBodyFrame(cfg)) return null;
    return mount(doc, cfg);
  }
  if (typeof document !== "undefined") {
    if (document.readyState === "loading")
      document.addEventListener("DOMContentLoaded", function () { load(document); });
    else load(document);
  }
  if (typeof module !== "undefined") module.exports = { validBodyFrame, mount };
})();
