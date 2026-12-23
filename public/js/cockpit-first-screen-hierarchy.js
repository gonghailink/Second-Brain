// First-screen three-second hierarchy client: brain first,
// nav second, buttons third — staggered entrance inside 3s,
// settled after. Backend config only
// (cockpit_first_screen_hierarchy); tampered payloads
// rejected whole. Reduced motion: everything visible at
// once. price=null, not deployed.
(function () {
  "use strict";
  function validHierarchy(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) return false;
    if (r.layer_name !== "first_screen_hierarchy") return false;
    if (r.target_id !== "cockpit-control-room") return false;
    if (r.mode !== "single_face" || r.side_columns !== 0) return false;
    if (!(r.window_ms <= 3000) || !(r.settle_ms <= r.window_ms)) return false;
    if (!Array.isArray(r.tiers) || r.tiers.length !== 3) return false;
    var roles = ["brain", "nav", "buttons"];
    for (var i = 0; i < 3; i++) {
      var t = r.tiers[i];
      if (!t || t.tier !== i + 1 || t.role !== roles[i]) return false;
      if (!(t.visual_weight > 0 && t.visual_weight <= 1)) return false;
      if (i > 0 && !(t.visual_weight < r.tiers[i - 1].visual_weight)) return false;
      if (t.entrance_delay_ms + t.entrance_ms > r.window_ms) return false;
    }
    if (!(r.tiers[0].min_area_share >= 0.45)) return false;
    if (!(r.tiers[2].min_touch_px >= 44)) return false;
    if (!r.glance || r.glance.brain_brightest !== true) return false;
    if (r.solid_fill !== false || r.solid_border !== false) return false;
    return Array.isArray(r.external_assets) && r.external_assets.length === 0;
  }
  function mount(doc, cfg) {
    if (!validHierarchy(cfg)) return null;
    var room = doc.getElementById(cfg.target_id);
    if (!room || room.getAttribute("data-first-screen-hierarchy")) return null;
    room.setAttribute("data-first-screen-hierarchy", cfg.density);
    room.style.setProperty("--hierarchy-settle-ms", cfg.settle_ms + "ms");
    room.style.setProperty("--hierarchy-nav-alpha", String(cfg.glance.nav_alpha));
    room.style.setProperty("--hierarchy-button-alpha", String(cfg.glance.button_alpha));
    cfg.tiers.forEach(function (t) {
      var el = t.selector.charAt(0) === "#"
        ? doc.getElementById(t.selector.slice(1))
        : room.querySelector(t.selector);
      if (!el) return;
      el.setAttribute("data-hierarchy-tier", String(t.tier));
      el.setAttribute("data-hierarchy-role", t.role);
      el.style.setProperty("--hierarchy-delay", t.entrance_delay_ms + "ms");
      el.style.setProperty("--hierarchy-ms", t.entrance_ms + "ms");
      el.style.setProperty("--hierarchy-brightness", String(t.brightness));
      el.classList.add(cfg.motion_enabled ? "hierarchy-enter" : "hierarchy-settled");
    });
    return room;
  }
  function boot() {
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch", method: "cockpit_first_screen_hierarchy",
        args: ["luxury", true, !!reduced] }),
    }).then(function (r) { return r.json(); })
      .then(function (cfg) { cfg = cfg && cfg.ok === true && "result" in cfg ? cfg.result : cfg; mount(document, cfg); })
      .catch(function () { /* unchoreographed face beats fake hierarchy */ });
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { validHierarchy: validHierarchy, mount: mount };
  } else if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else boot();
})();
