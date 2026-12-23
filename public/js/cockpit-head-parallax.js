// Head-coupled parallax client: mouse (desktop) and phone
// tilt (deviceorientation, explicit tap opt-in for iOS
// permission) shift the single-face hologram layers by depth
// — far barely, near most — like looking into a hologram.
// Backend config only (cockpit_head_parallax); tampered
// payloads rejected whole. Sensor data never leaves device.
// Reduced motion: still. price=null, not deployed.
(function () {
  "use strict";
  function valid(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) return false;
    if (r.layer_name !== "head_parallax") return false;
    if (r.target_id !== "cockpit-control-room") return false;
    if (r.single_face !== true || r.side_columns !== 0) return false;
    if (r.solid_fill !== false || r.solid_border !== false) return false;
    if (!Array.isArray(r.layers) || r.layer_count !== 3) return false;
    var d = r.layers.map(function (l) { return l && l.depth; });
    if (!(d[0] < d[1] && d[1] < d[2] && d[2] === 1)) return false;
    if (!r.mouse || !r.mouse.enabled || !(r.mouse.max_shift_px > 0)) return false;
    if (!(r.mouse.lerp > 0 && r.mouse.lerp < 1)) return false;
    if (!r.tilt || r.tilt.requires_opt_in !== true) return false;
    if (r.tilt.sensor_stays_on_device !== true || r.tilt.uploaded !== false) return false;
    if (!r.compose || !r.compose.with_drag_rotate) return false;
    if (typeof r.motion_enabled !== "boolean") return false;
    return Array.isArray(r.external_assets) && r.external_assets.length === 0;
  }
  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function mount(doc, cfg) {
    if (!valid(cfg)) return null;
    var room = doc.getElementById(cfg.target_id);
    if (!room || room.getAttribute("data-head-parallax")) return room;
    room.setAttribute("data-head-parallax", cfg.density);
    if (!cfg.motion_enabled) return room; // still hologram
    var tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
    function frame() {
      raf = 0;
      cx += (tx - cx) * cfg.mouse.lerp;
      cy += (ty - cy) * cfg.mouse.lerp;
      room.style.setProperty("--head-x", cx.toFixed(4));
      room.style.setProperty("--head-y", cy.toFixed(4));
      room.style.setProperty("--head-yaw", (cx * cfg.mouse.max_yaw_deg).toFixed(3) + "deg");
      room.style.setProperty("--head-pitch", (-cy * cfg.mouse.max_pitch_deg).toFixed(3) + "deg");
      // Depth-differential shift: each layer by its parallax_px.
      cfg.layers.forEach(function (l) {
        var els = room.querySelectorAll("[data-holo-layer='" + l.id + "']");
        els.forEach(function (el) {
          el.style.transform = "translate3d(" + (-cx * l.parallax_px).toFixed(2) +
            "px," + (-cy * l.parallax_px * 0.7).toFixed(2) + "px,0)";
        });
      });
      if (Math.abs(tx - cx) > 0.001 || Math.abs(ty - cy) > 0.001) raf = requestAnimationFrame(frame);
    }
    function kick() { if (!raf && !doc.hidden) frame(); }
    frame(); // static first frame sync: vars set on first paint
    room.addEventListener("pointermove", function (e) {
      if (e.pointerType === "touch") return; // touch drags organ, tilt moves head
      var r = room.getBoundingClientRect();
      tx = clamp(((e.clientX - r.left) / r.width) * 2 - 1, -1, 1);
      ty = clamp(((e.clientY - r.top) / r.height) * 2 - 1, -1, 1);
      kick();
    }, { passive: true });
    room.addEventListener("pointerleave", function () { tx = 0; ty = 0; kick(); });
    // Phone tilt: only after explicit tap (iOS permission).
    var btn = doc.createElement("button");
    btn.type = "button";
    btn.textContent = "Tilt";
    btn.setAttribute("aria-label", "Enable tilt parallax");
    btn.style.cssText = "min-width:44px;min-height:44px;border-radius:999px;" +
      "background:transparent;color:var(--holo-cyan-pale);border:1px solid rgba(34,211,238,.6);cursor:pointer";
    btn.addEventListener("click", function () {
      function listen() {
        window.addEventListener("deviceorientation", function (e) {
          if (e.gamma === null || e.beta === null) return;
          tx = clamp(e.gamma / cfg.tilt.gamma_range_deg, -1, 1);
          ty = clamp((e.beta - cfg.tilt.beta_neutral_deg) / cfg.tilt.beta_range_deg, -1, 1);
          kick();
        }, { passive: true });
        btn.remove();
      }
      if (typeof DeviceOrientationEvent !== "undefined" &&
          typeof DeviceOrientationEvent.requestPermission === "function") {
        DeviceOrientationEvent.requestPermission().then(function (s) {
          if (s === "granted") listen();
          else btn.textContent = cfg.tilt.unsupported_named;
        }).catch(function () { btn.textContent = cfg.tilt.unsupported_named; });
      } else if (typeof DeviceOrientationEvent !== "undefined") listen();
      else btn.textContent = cfg.tilt.unsupported_named;
    });
    room.appendChild(btn);
    return room;
  }
  function load() {
    var call = window.cockpitCall || window.__cockpitCall;
    if (typeof call !== "function") return;
    call("cockpit_head_parallax", ["luxury", true, false, false])
      .then(function (r) { mount(document, r); }).catch(function (e) { if (window.CockpitMountGuard) window.CockpitMountGuard.report("head_parallax", false, e && e.message); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", load);
  else load();
  window.CockpitHeadParallax = { valid: valid, mount: mount };
})();
