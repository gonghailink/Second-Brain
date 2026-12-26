// Luxury cockpit frame client: cyan circuit light-traces on the
// deep-space porthole border. Renders backend config only
// (cockpit_luxury_frame); tampered payloads rejected. SVG
// overlay, pointer-events none, pulses pause when hidden,
// reduced-motion = static frame. price=null, not deployed.
(function () {
  "use strict";
  function holoVar(name){try{return getComputedStyle(document.documentElement).getPropertyValue(name).trim();}catch(e){return "";}}
  function inBox(p) { return p && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1; }
  function validFrame(r) {
    return !!r && r.ok === true && r.price === null && r.purchasable === false &&
      Array.isArray(r.traces) && r.trace_count === r.traces.length && r.trace_count > 0 &&
      Array.isArray(r.corners) && r.corners.length === 4 &&
      typeof r.motion_enabled === "boolean" && r.pulse_ms > 0 &&
      r.via_count === r.traces.reduce(function (n, t) { return n + (t.vias ? t.vias.length : 0); }, 0) &&
      !!r.prominence && r.prominence.brain_first === true &&
      r.prominence.trace_alpha_cap <= 0.42 && r.prominence.trace_width_cap <= 1.4 &&
      r.prominence.glow_px <= 3 &&
      r.traces.every(function (t) {
        return t && Array.isArray(t.points) && t.points.length >= 3 &&
          t.points.every(inBox) && t.vias.every(inBox) &&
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
  function mount(host, cfg) {
    if (!validFrame(cfg)) throw new Error("bad_frame_response");
    if (getComputedStyle(host).position === "static") host.style.position = "relative";
    var svg = el("svg", { "class": "cockpit-luxury-frame", "aria-hidden": "true",
      viewBox: "0 0 1000 1000", preserveAspectRatio: "none" });
    svg.style.cssText = "position:absolute;inset:0;width:100%;height:100%;" +
      "pointer-events:none;filter:" + cfg.glow + ";z-index:0"; // border bottom layer
    var inset = cfg.inset * 1000;
    svg.appendChild(el("rect", { x: inset, y: inset, width: 1000 - inset * 2,
      height: 1000 - inset * 2, rx: 26, fill: "none", stroke: cfg.rail, "stroke-width": 1.2 }));
    cfg.traces.forEach(function (t) {
      var d = t.points.map(function (p, i) {
        return (i ? "L" : "M") + (p.x * 1000).toFixed(1) + " " + (p.y * 1000).toFixed(1);
      }).join(" ");
      svg.appendChild(el("path", { d: d, fill: "none", stroke: t.tint,
        "stroke-width": t.width, opacity: t.alpha, "stroke-linejoin": "round" }));
      t.vias.forEach(function (v) {
        svg.appendChild(el("circle", { cx: v.x * 1000, cy: v.y * 1000, r: 2.3,
          fill: holoVar("--holo-teal-dark"), stroke: t.tint, "stroke-width": 1, opacity: t.alpha }));
      });
    });
    cfg.corners.forEach(function (c) {
      var x = c.x * 1000, y = c.y * 1000, arm = c.arm * 1000;
      svg.appendChild(el("path", { fill: "none", stroke: holoVar("--holo-cyan-pale"), "stroke-width": 2.1, opacity: cfg.prominence.corner_alpha,
        "stroke-linecap": "round",
        d: "M" + (x + c.dx * arm) + " " + y + " L" + x + " " + y + " L" + x + " " + (y + c.dy * arm) }));
    });
    var pulses = [];
    if (cfg.motion_enabled) {
      for (var i = 0; i < 4; i++) {
        var dot = el("circle", { r: 3.2, fill: holoVar("--holo-ice"), opacity: 0.55 });
        svg.appendChild(dot); pulses.push(dot);
      }
    }
    host.appendChild(svg);
    var raf = 0, running = cfg.motion_enabled;
    function frame(t) {
      if (!running) return;
      pulses.forEach(function (dot, i) {
        var u = ((t / cfg.pulse_ms) + i / pulses.length) % 1;
        // Perimeter walk on the inset rect (matches core geometry).
        var lo = cfg.inset, hi = 1 - cfg.inset, side = hi - lo, d = u * side * 4, x, y;
        if (d < side) { x = lo + d; y = lo; }
        else if (d < side * 2) { x = hi; y = lo + d - side; }
        else if (d < side * 3) { x = hi - (d - side * 2); y = hi; }
        else { x = lo; y = hi - (d - side * 3); }
        dot.setAttribute("cx", x * 1000); dot.setAttribute("cy", y * 1000);
      });
      raf = requestAnimationFrame(frame);
    }
    document.addEventListener("visibilitychange", function () {
      running = !document.hidden && cfg.motion_enabled;
      if (running) raf = requestAnimationFrame(frame); else cancelAnimationFrame(raf);
    });
    if (running) frame(performance.now()); // static first frame sync
    return { svg: svg, stop: function () { running = false; cancelAnimationFrame(raf); } };
  }
  async function load(host) {
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var res = await fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch", method: "cockpit_luxury_frame",
        args: ["luxury", true, reduced] }),
    });
    var result = await res.json();
    result = result && result.ok === true && "result" in result ? result.result : result;
    if (!res.ok || !validFrame(result)) throw new Error("bad_frame_response");
    return mount(host, result);
  }
  var api = { validFrame: validFrame, mount: mount, load: load };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.CockpitLuxuryFrame = api;
    document.addEventListener("DOMContentLoaded", function () {
      ["cockpit-starfield", "cockpit-hologram-starmap-wrap"].forEach(function (id) {
        var host = document.getElementById(id);
        if (host) load(host).catch(function (e) { if (window.CockpitMountGuard) window.CockpitMountGuard.report("luxury_frame", false, e && e.message); if (window.CockpitNebulaFallback) window.CockpitNebulaFallback.mount(host, "luxury-frame"); });
      });
    });
  }
})();
