// Body lightup layer 4 client: switch-on / tier-upgrade
// glow ceremony INSIDE #cockpit-control-room （点亮时刻入
// 本体）. Fetches ceremony config (cockpit_body_lightup)
// plus pending moments from the existing lightup ledger
// face; plays expanding rings from brain center once per
// moment, then marks seen. Tampered payloads rejected
// whole; pointer-events none; reduced-motion static;
// sound never auto-plays. price=null, not deployed.
(function () {
  "use strict";
  function validCfg(r) {
    return !!r && r.ok === true && r.price === null &&
      r.purchasable === false && r.layer === 4 &&
      r.target_id === "cockpit-control-room" &&
      r.pointer_events === "none" && r.solid_fill === false &&
      r.solid_border === false && r.sound === false &&
      r.z_index > r.frame_z_index &&
      /^#[0-9a-f]{6}$/i.test(r.color || "") &&
      r.ring_count > 0 && r.duration_ms > 0 &&
      r.center && r.center.x === 0.5 && r.center.y === 0.5 &&
      r.moment_source === "lightup_moment_face" &&
      r.plays_once_per_moment === true;
  }
  function validFace(r) {
    return !!r && r.ok === true && r.price === null &&
      r.purchasable === false && Array.isArray(r.pending) &&
      r.pending_count === r.pending.length &&
      r.pending.every(function (m) {
        return m && typeof m.moment_id === "string" && m.moment_id &&
          typeof m.headline_zh === "string" && m.headline_zh &&
          m.glow && /^#[0-9a-f]{6}$/i.test(m.glow.color || "") &&
          m.glow.duration_ms > 0 && m.glow.sound === false;
      });
  }
  async function call(method, args) {
    var res = await fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch", method: method, args: args || [] }),
    });
    return res.json().then(function (j) { return j && j.ok === true && "result" in j ? j.result : j; });
  }
  function play(doc, cfg, moment) {
    var wrap = doc.getElementById(cfg.target_id);
    if (!wrap) return null;
    if (getComputedStyle(wrap).position === "static") wrap.style.position = "relative";
    var old = wrap.querySelector(":scope > div.cockpit-body-lightup");
    if (old) old.remove();
    var host = doc.createElement("div");
    host.className = "cockpit-body-lightup";
    host.setAttribute("aria-hidden", "true");
    host.style.cssText = "position:absolute;inset:0;pointer-events:none;" +
      "overflow:hidden;z-index:" + cfg.z_index;
    var color = (moment && moment.glow && moment.glow.color) || cfg.color;
    for (var i = 0; i < cfg.ring_count; i++) {
      var ring = doc.createElement("div");
      var size = 120 + i * 90;
      ring.style.cssText = "position:absolute;left:50%;top:50%;" +
        "width:" + size + "px;height:" + size + "px;border-radius:50%;" +
        "border:2px solid " + color + ";box-shadow:0 0 24px " + color + ";" +
        "transform:translate(-50%,-50%) scale(.4);opacity:.9";
      host.appendChild(ring);
      if (cfg.motion_enabled && ring.animate) {
        ring.animate([
          { transform: "translate(-50%,-50%) scale(.4)", opacity: .9 },
          { transform: "translate(-50%,-50%) scale(2.6)", opacity: 0 },
        ], { duration: cfg.duration_ms, delay: i * cfg.ring_delay_ms,
          easing: "ease-out", fill: "forwards" });
      }
    }
    var label = doc.createElement("div");
    label.textContent = moment ? moment.headline_zh : cfg.summary_zh;
    label.style.cssText = "position:absolute;left:50%;top:62%;" +
      "transform:translateX(-50%);color:" + color +
      ";font-size:15px;letter-spacing:.18em;text-shadow:0 0 12px " + color;
    host.appendChild(label);
    wrap.appendChild(host);
    setTimeout(function () { host.remove(); },
      cfg.motion_enabled ? cfg.duration_ms + cfg.ring_count * cfg.ring_delay_ms : 2600);
    return host;
  }
  async function mount() {
    try {
      var cfg = await call("cockpit_body_lightup", ["luxury"]);
      if (!validCfg(cfg)) return;
      var face = await call("lightup_moment_face", []);
      if (!validFace(face) || !face.pending.length) return;
      var moment = face.pending[0];
      if (!play(document, cfg, moment)) return;
      await call("lightup_moment_seen", [moment.moment_id]);
    } catch (e) { if (window.CockpitMountGuard) window.CockpitMountGuard.report("body_lightup", false, e && e.message); }
  }
  if (typeof document !== "undefined" && document.readyState !== "loading") mount();
  else if (typeof document !== "undefined")
    document.addEventListener("DOMContentLoaded", mount);
  if (typeof module !== "undefined" && module.exports)
    module.exports = { validCfg: validCfg, validFace: validFace };
})();
