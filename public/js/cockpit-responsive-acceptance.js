// Cockpit responsive acceptance client: applies breakpoint
// tokens (columns / touch floor / font floor) from backend
// config (cockpit_responsive_acceptance) and renders the
// checklist. Tampered payloads rejected whole.
// price=null prototype, not deployed.
(function () {
  "use strict";
  var BPS = ["mobile", "tablet", "desktop"];
  function classify(width) {
    if (typeof width !== "number" || !(width > 0)) return null;
    if (width <= 767) return "mobile";
    if (width <= 1023) return "tablet";
    return "desktop";
  }
  function validResponsive(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false)
      return false;
    if (BPS.indexOf(r.breakpoint) < 0) return false;
    if (classify(r.width) !== r.breakpoint) return false;
    if (!Array.isArray(r.checklist) || r.checklist.length !== 6) return false;
    if (!Array.isArray(r.parity) || r.parity_count !== r.parity.length)
      return false;
    if (!Array.isArray(r.failures)) return false;
    var failed = r.checklist.filter(function (c) { return !c.pass; })
      .map(function (c) { return c.key; });
    if (failed.join(",") !== r.failures.join(",")) return false;
    if (r.verdict !== (failed.length === 0 ? "pass" : "fail")) return false;
    if (r.breakpoint !== "desktop" && r.touch_min_px < 44) return false;
    return r.parity.every(function (p) {
      return p && typeof p.key === "string" &&
        p.pass === (p.mobile === true && p.desktop === true);
    });
  }
  function apply(el, cfg) {
    if (!validResponsive(cfg)) throw new Error("bad_responsive_response");
    el.setAttribute("data-breakpoint", cfg.breakpoint);
    el.style.setProperty("--cockpit-columns", String(cfg.columns));
    el.style.setProperty("--cockpit-touch-min", cfg.touch_min_px + "px");
    el.style.setProperty("--cockpit-font-min", cfg.font_min_px + "px");
    el.textContent = "";
    var head = document.createElement("div");
    head.textContent = cfg.summary_zh;
    el.appendChild(head);
    cfg.checklist.forEach(function (c) {
      var row = document.createElement("div");
      row.setAttribute("data-check", c.key);
      row.style.minHeight = cfg.touch_min_px + "px";
      row.textContent = (c.pass ? "✓ " : "✗ ") + c.label_zh + " · " + c.detail_zh;
      el.appendChild(row);
    });
    return { breakpoint: cfg.breakpoint, verdict: cfg.verdict };
  }
  async function load(el, width) {
    var res = await fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch",
        method: "cockpit_responsive_acceptance",
        args: [width || window.innerWidth] }),
    });
    var result = await res.json();
    result = result && result.ok === true && "result" in result ? result.result : result;
    if (!res.ok || !validResponsive(result))
      throw new Error("bad_responsive_response");
    return apply(el, result);
  }
  var api = { validResponsive: validResponsive, classify: classify,
    apply: apply, load: load };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.CockpitResponsiveAcceptance = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-responsive-acceptance");
      if (el) load(el).catch(function () { /* honest: no fake verdict */ });
    });
  }
})();
