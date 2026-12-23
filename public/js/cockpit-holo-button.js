// Mobile holographic button client: touch ripple rings with
// light propagation, magnetic amplification toward the finger,
// cyan outline glow, press dip. Backend config only
// (cockpit_holo_button); tampered payloads rejected whole.
// Touch target >= 44px enforced in CSS. Reduced motion =
// static outline. price=null prototype, not deployed.
(function () {
  "use strict";
  function validCfg(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) return false;
    if (r.min_touch_target_px !== 44 || r.touch_target_px < 44) return false;
    if (typeof r.motion_enabled !== "boolean" || r.outline_always !== true) return false;
    if (r.ripple_enabled !== r.motion_enabled) return false;
    if (!(r.magnet_scale > 1 && r.magnet_scale <= 1.15)) return false;
    if (!(r.press_scale < 1 && r.press_scale >= 0.9)) return false;
    if (typeof r.button_selector !== "string" || !r.button_selector) return false;
    return true;
  }
  function install(doc, cfg) {
    var style = doc.createElement("style");
    style.id = "cockpit-holo-button-style";
    style.textContent =
      cfg.button_selector + "{min-width:" + cfg.touch_target_px + "px;" +
      "min-height:" + cfg.touch_target_px + "px;position:relative;" +
      "border:1px solid " + cfg.outline + ";" +
      "box-shadow:0 0 " + cfg.glow_px + "px " + cfg.glow + "," +
      "inset 0 0 12px rgba(34,211,238,0.18);" +
      "transition:transform 160ms ease,box-shadow 160ms ease;" +
      "-webkit-tap-highlight-color:transparent;touch-action:manipulation}" +
      ".holo-ripple{position:absolute;border-radius:50%;pointer-events:none;" +
      "border:1.5px solid " + cfg.outline + ";" +
      "box-shadow:0 0 14px " + cfg.glow + ";transform:translate(-50%,-50%)}";
    doc.head.appendChild(style);
    if (!cfg.motion_enabled) return; // static outline only
    doc.addEventListener("pointerdown", function (ev) {
      var btn = ev.target.closest && ev.target.closest(cfg.button_selector);
      if (!btn || btn.disabled) return;
      var rect = btn.getBoundingClientRect();
      var x = ev.clientX - rect.left, y = ev.clientY - rect.top;
      var ox = Math.max(0, Math.min(1, x / Math.max(1, rect.width)));
      var oy = Math.max(0, Math.min(1, y / Math.max(1, rect.height)));
      btn.style.transformOrigin = (ox * 100) + "% " + (oy * 100) + "%";
      btn.style.transform = "scale(" + cfg.press_scale + ")";
      var maxR = Math.hypot(Math.max(x, rect.width - x),
        Math.max(y, rect.height - y));
      for (var i = 0; i < cfg.ripple_rings; i++) {
        (function (ring) {
          var el = doc.createElement("span");
          el.className = "holo-ripple";
          el.style.left = x + "px"; el.style.top = y + "px";
          btn.appendChild(el);
          var start = performance.now() + ring * cfg.ring_delay_ms;
          function frame(now) {
            var t = (now - start) / cfg.ripple_ms;
            if (t < 0) { requestAnimationFrame(frame); return; }
            if (t >= 1) { el.remove(); return; }
            var ease = 1 - Math.pow(1 - t, 3);
            var d = maxR * 2 * ease;
            el.style.width = d + "px"; el.style.height = d + "px";
            el.style.opacity = String((1 - t) * 0.85);
            requestAnimationFrame(frame);
          }
          requestAnimationFrame(frame);
        })(i);
      }
      function release() {
        btn.style.transform = "scale(" + cfg.magnet_scale + ")";
        setTimeout(function () { btn.style.transform = ""; }, 180);
        doc.removeEventListener("pointerup", release);
        doc.removeEventListener("pointercancel", release);
      }
      doc.addEventListener("pointerup", release);
      doc.addEventListener("pointercancel", release);
    }, { passive: true });
  }
  async function boot() {
    try {
      var reduced = window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      var res = await fetch("/cockpit/api/call", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ column: "membership-switch",
          method: "cockpit_holo_button", args: ["luxury", true, !!reduced] }),
      });
      var cfg = await res.json();
      cfg = cfg && cfg.ok === true && "result" in cfg ? cfg.result : cfg;
      if (validCfg(cfg)) install(document, cfg);
    } catch (e) { /* fail closed: plain buttons stay */ }
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
