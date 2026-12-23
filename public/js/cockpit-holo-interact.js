// Holo interact client: wraps the existing body-starmap
// host so the hologram LOOKS and MOVES like a hologram —
// 3-layer parallax, levitation float, drag-rotate in 3D
// (spring back), colorful breathing glow halo. Backend
// config only (cockpit_holo_interact); tampered payloads
// rejected whole. Organ pan/zoom/tap untouched underneath.
// Reduced motion: still, no float/parallax/rotate anim.
// price=null, not deployed.
(function () {
  "use strict";
  function validHoloInteract(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) return false;
    if (r.layer_name !== "holo_interact") return false;
    if (r.target_id !== "cockpit-hologram-brain") return false;
    if (r.host_class !== "cockpit-body-starmap") return false;
    if (r.wraps_existing_organ !== true) return false;
    if (r.solid_fill !== false || r.solid_border !== false) return false;
    if (!Array.isArray(r.layers) || r.layer_count !== 3 || r.layers.length !== 3) return false;
    var depths = r.layers.map(function (l) { return l && l.depth; });
    if (!(depths[0] < depths[1] && depths[1] < depths[2] && depths[2] === 1)) return false;
    if (!r.layers.every(function (l) { return l.parallax_px > 0; })) return false;
    if (!(r.perspective_px >= 600)) return false;
    if (!r.parallax || !r.parallax.pointer || !(r.parallax.lerp > 0 && r.parallax.lerp < 1)) return false;
    if (!r.float || !r.float.levitate || !(r.float.amplitude_px > 0)) return false;
    var d = r.drag_rotate;
    if (!d || !d.enabled || !d.composes_with_pan_zoom) return false;
    if (!(d.max_yaw_deg > 0 && d.max_yaw_deg <= 30)) return false;
    if (!(d.max_pitch_deg > 0 && d.max_pitch_deg <= 20)) return false;
    if (!r.glow || r.glow.colorful !== true) return false;
    if (!Array.isArray(r.glow.colors) || r.glow.colors.length < 3) return false;
    if (typeof r.motion_enabled !== "boolean") return false;
    return Array.isArray(r.external_assets) && r.external_assets.length === 0;
  }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function mount(doc, cfg) {
    if (!validHoloInteract(cfg)) return null;
    var center = doc.getElementById(cfg.target_id);
    if (!center) return null;
    var host = center.querySelector(":scope > ." + cfg.host_class);
    if (!host) return null; // starmap organ not up yet; load() retries
    if (host.getAttribute("data-holo-interact")) return host;
    host.setAttribute("data-holo-interact", cfg.density);
    // Colorful glow halo behind the hologram.
    var halo = doc.createElement("div");
    halo.className = "cockpit-holo-halo";
    halo.setAttribute("aria-hidden", "true");
    halo.style.cssText = "position:absolute;inset:8%;border-radius:50%;" +
      "pointer-events:none;z-index:0;filter:blur(" + cfg.glow.halo_blur_px + "px);" +
      "opacity:" + cfg.glow.halo_opacity + ";background:radial-gradient(circle at 38% 42%," +
      cfg.glow.colors[0] + "66,transparent 55%),radial-gradient(circle at 64% 58%," +
      cfg.glow.colors[2] + "55,transparent 55%),radial-gradient(circle at 52% 78%," +
      cfg.glow.colors[1] + "44,transparent 50%)";
    center.insertBefore(halo, host);
    center.style.perspective = cfg.perspective_px + "px";
    host.style.transformStyle = "preserve-3d";
    host.style.willChange = "transform, filter";
    host.style.filter = cfg.glow.drop_shadow;
    if (!cfg.motion_enabled) return host; // still hologram
    var tx = 0, ty = 0, cx = 0, cy = 0;      // parallax target/current
    var yaw = 0, pitch = 0, dragging = false, lx = 0, ly = 0, raf = 0;
    var t0 = performance.now();
    function frame(now) {
      cx += (tx - cx) * cfg.parallax.lerp;
      cy += (ty - cy) * cfg.parallax.lerp;
      if (!dragging) { yaw *= 0.92; pitch *= 0.92; } // spring back
      var bob = Math.sin((now - t0) / cfg.float.period_ms * Math.PI * 2) *
        cfg.float.amplitude_px;
      var breathe = 0.85 + 0.15 * Math.sin((now - t0) / cfg.glow.breathe_ms * Math.PI * 2);
      halo.style.opacity = String(cfg.glow.halo_opacity * breathe);
      halo.style.transform = "translate(" + (cx * cfg.layers[0].depth) + "px," +
        (cy * cfg.layers[0].depth + bob * 0.4) + "px)";
      host.style.transform =
        "translate3d(" + (cx * cfg.layers[2].depth) + "px," +
        (cy * cfg.layers[2].depth + bob) + "px,0)" +
        " rotateY(" + yaw + "deg) rotateX(" + pitch + "deg)";
      raf = requestAnimationFrame(frame);
    }
    frame(performance.now()); // static first frame sync; rAF continues in frame
    center.addEventListener("pointermove", function (e) {
      var r = center.getBoundingClientRect();
      if (!r.width) return;
      tx = ((e.clientX - r.left) / r.width - 0.5) * 2 * cfg.parallax.max_shift_px;
      ty = ((e.clientY - r.top) / r.height - 0.5) * 2 * cfg.parallax.max_shift_px * 0.7;
      if (dragging) {
        yaw = clamp(yaw + (e.clientX - lx) * cfg.drag_rotate.deg_per_px,
          -cfg.drag_rotate.max_yaw_deg, cfg.drag_rotate.max_yaw_deg);
        pitch = clamp(pitch - (e.clientY - ly) * cfg.drag_rotate.deg_per_px,
          -cfg.drag_rotate.max_pitch_deg, cfg.drag_rotate.max_pitch_deg);
      }
      lx = e.clientX; ly = e.clientY;
    });
    center.addEventListener("pointerdown", function (e) {
      dragging = true; lx = e.clientX; ly = e.clientY;
    });
    ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) {
      center.addEventListener(ev, function () { dragging = false; });
    });
    if (typeof document !== "undefined")
      document.addEventListener("visibilitychange", function () {
        if (document.hidden) cancelAnimationFrame(raf);
        else raf = requestAnimationFrame(frame);
      });
    return host;
  }
  async function load(doc) {
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var res = await fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch", method: "cockpit_holo_interact",
        args: ["luxury", true, reduced] }),
    });
    var cfg = await res.json();
    cfg = cfg && cfg.ok === true && "result" in cfg ? cfg.result : cfg;
    if (!validHoloInteract(cfg)) return null;
    var host = mount(doc, cfg);
    if (host) return host;
    // Starmap host mounts async; wait for it once.
    return new Promise(function (resolve) {
      var mo = new MutationObserver(function () {
        var h = mount(doc, cfg);
        if (h) { mo.disconnect(); resolve(h); }
      });
      mo.observe(doc.body, { childList: true, subtree: true });
      setTimeout(function () { mo.disconnect(); resolve(null); }, 15000);
    });
  }
  if (typeof document !== "undefined") {
    if (document.readyState === "loading")
      document.addEventListener("DOMContentLoaded", function () { load(document); });
    else load(document);
  }
  if (typeof module !== "undefined") module.exports = { validHoloInteract, mount };
})();
