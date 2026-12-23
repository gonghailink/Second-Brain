// Body starmap layer 3 client: fan lines deleted
// (helmsman 2026-12-24 03:11). No skeleton organs, no
// satellite dots, no fan links, no labels. The facade
// center now mounts the user's knowledge graph single
// source (CockpitKnowledgeStarmap): knowledge points
// twinkle and auto-connect point-to-point with thin
// holographic association lines (03:14), touch opens the
// entry. Tampered payloads rejected whole.
// price=null, not deployed.
(function () {
  "use strict";
  function validBodyStarmap(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) return false;
    if (r.layer !== 3 || r.target_id !== "cockpit-control-room") return false;
    if (r.center_id !== "cockpit-hologram-brain") return false;
    if (r.pointer_events !== "auto") return false;
    if (r.solid_fill !== false || r.solid_border !== false) return false;
    // Fan layer must stay deleted: any node/link restores it.
    if (!Array.isArray(r.nodes) || r.nodes.length !== 0 || r.node_count !== 0) return false;
    if (r.skeleton_count !== 0 || r.satellite_count !== 0) return false;
    if (!Array.isArray(r.links) || r.links.length !== 0 || r.link_count !== 0) return false;
    if (r.fan !== false || r.rings !== false || r.labels !== false) return false;
    var kg = r.knowledge_graph;
    if (!kg || kg.source !== "cockpit_knowledge_starmap") return false;
    if (kg.points !== "user_knowledge" || kg.auto_connect !== true) return false;
    if (!Array.isArray(kg.edge_kinds) || kg.edge_kinds.join(",") !== "tag,web") return false;
    if (kg.line !== "thin_hologram" || kg.twinkle !== true || kg.touch_open !== true) return false;
    if (typeof r.motion_enabled !== "boolean") return false;
    return Array.isArray(r.column_ids) && r.column_ids.length === 3;
  }
  function mount(doc, cfg) {
    if (!validBodyStarmap(cfg)) return null;
    var center = doc.getElementById(cfg.center_id);
    var organ = typeof window !== "undefined" && window.CockpitKnowledgeStarmap;
    if (!center || !organ || typeof organ.load !== "function") return null;
    if (getComputedStyle(center).position === "static") center.style.position = "relative";
    var old = center.querySelector(":scope > .cockpit-body-starmap");
    if (old) old.remove();
    var host = doc.createElement("div");
    host.className = "cockpit-body-starmap";
    host.setAttribute("aria-label",
      (typeof getLocale === "function" ? getLocale()
        : (doc.documentElement.lang || "en").slice(0, 2)) === "zh"
        ? "用户知识图谱：知识星自动关联连线，摸星直达知识"
        : "Your knowledge graph: knowledge stars auto-connected, touch a star to open it");
    host.style.cssText = "position:absolute;inset:0;z-index:" + cfg.z_index;
    center.appendChild(host);
    center.setAttribute("data-body-starmap", cfg.density);
    center.setAttribute("data-fan-lines", "deleted");
    center.setAttribute("data-knowledge-graph", "auto-connect");
    organ.load(host, undefined, { facade: true }).then(function (handle) {
      if (handle && handle.canvas) {
        handle.canvas.dataset.facadeKnowledgeGraph = "auto-connect";
        host.dataset.knowledgePoints = "mounted";
      }
    }).catch(function () { host.dataset.knowledgePoints = "unavailable"; });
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
