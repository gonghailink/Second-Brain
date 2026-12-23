// Body starmap layer 3 client: hologram starmap TOUCH layer
// mounted in the control-room CENTER column
// (#cockpit-hologram-brain). Renders backend config only
// (cockpit_body_starmap); tampered payloads rejected whole.
// Touch rendering delegated to the existing
// CockpitHologramStarmap organ (drag/pinch/wheel/tap ripple/
// light wave, motion toggle) — single source. This layer
// takes touch inside the center column; frame light above
// it stays pointer-events none. price=null, not deployed.
(function () {
  "use strict";
  function inBox(p) { return p && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1; }
  function validBodyStarmap(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) return false;
    if (r.layer !== 3 || r.target_id !== "cockpit-control-room") return false;
    if (r.center_id !== "cockpit-hologram-brain") return false;
    if (r.pointer_events !== "auto" || r.touch_action !== "none") return false;
    if (r.solid_fill !== false || r.solid_border !== false) return false;
    if (!r.brain_center || r.brain_center.x !== 0.5 || r.brain_center.y !== 0.5) return false;
    if (!Array.isArray(r.nodes) || r.node_count !== r.nodes.length) return false;
    if (r.node_count !== r.skeleton_count + r.satellite_count) return false;
    if (!Array.isArray(r.links) || r.link_count !== r.links.length) return false;
    var ids = {};
    for (var i = 0; i < r.nodes.length; i++) {
      var n = r.nodes[i];
      if (!n || typeof n.id !== "string" || !n.id || ids[n.id] || !inBox(n)) return false;
      ids[n.id] = 1;
    }
    var brain = r.nodes.filter(function (n) { return n.id === "brain"; })[0];
    if (!brain || brain.x !== 0.66 || brain.y !== 0.18) return false;
    var bc = r.brain_node_clear;
    if (!bc || bc.clear_of_brain !== true || bc.anchor !== "upper_right") return false;
    if (!(bc.node_x === brain.x && bc.node_y === brain.y)) return false;
    if (!(brain.y <= bc.max_y && bc.max_y <= 0.2 && brain.x >= bc.min_x && bc.min_x >= 0.6)) return false;
    if (!r.links.every(function (l) {
      return Array.isArray(l) && ids[l[0]] && ids[l[1]] && l[0] !== l[1];
    })) return false;
    var t = r.touch;
    if (!t || !t.drag_pan || !t.pinch_zoom || !t.wheel_zoom ||
        !t.tap_ripple || !t.tap_light_wave) return false;
    if (!(t.min_scale > 0 && t.max_scale > t.min_scale)) return false;
    if (!(t.hit_radius_px >= 44)) return false;
    if (typeof r.motion_enabled !== "boolean") return false;
    return Array.isArray(r.column_ids) && r.column_ids.length === 3;
  }
  function mount(doc, cfg) {
    if (!validBodyStarmap(cfg)) return null;
    var center = doc.getElementById(cfg.center_id);
    var organ = typeof window !== "undefined" && window.CockpitHologramStarmap;
    if (!center || !organ || typeof organ.mount !== "function") return null;
    if (getComputedStyle(center).position === "static") center.style.position = "relative";
    var old = center.querySelector(":scope > .cockpit-body-starmap");
    if (old) old.remove();
    var host = doc.createElement("div");
    host.className = "cockpit-body-starmap";
    host.setAttribute("aria-label",
      (typeof getLocale === "function" ? getLocale()
        : (doc.documentElement.lang || "en").slice(0, 2)) === "zh"
        ? "全息星图触摸层：拖动平移，双指缩放，点星传光"
        : "Holographic starmap touch layer: drag to pan, pinch to zoom, tap a star to send light");
    host.style.cssText = "position:absolute;inset:0;z-index:" + cfg.z_index +
      ";touch-action:none";
    center.appendChild(host);
    var handle = organ.mount(host, {
      nodes: cfg.nodes, links: cfg.links, motion: cfg.motion_enabled,
    });
    if (!handle) { host.remove(); return null; }
    center.setAttribute("data-body-starmap", cfg.density);
    center.setAttribute("data-brain-node-clear", "upper-right");
    return host;
  }
  async function load(doc) {
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var res = await fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch", method: "cockpit_body_starmap",
        args: ["luxury", true, reduced] }),
    });
    var cfg = await res.json();
    cfg = cfg && cfg.ok === true && "result" in cfg ? cfg.result : cfg;
    if (!validBodyStarmap(cfg)) return null;
    return mount(doc, cfg);
  }
  if (typeof document !== "undefined") {
    if (document.readyState === "loading")
      document.addEventListener("DOMContentLoaded", function () { load(document); });
    else load(document);
  }
  if (typeof module !== "undefined") module.exports = { validBodyStarmap, mount };
})();
