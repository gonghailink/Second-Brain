// Body typography layer 6 client: serif wide-tracking
// type + thin-line icons inside #cockpit-control-room
// single face （奢侈字体图标入本体）. CSS vars from the
// luxury typography organ; panel buttons gain self-drawn
// glyphs. Tampered payloads rejected whole. price=null.
(function () {
  "use strict";
  function validCfg(r) {
    return !!r && r.ok === true && r.price === null &&
      r.purchasable === false && r.layer === 6 &&
      r.target_id === "cockpit-control-room" &&
      r.mode === "single_face" && r.grid === 24 &&
      r.fill === "none" && r.stroke_linecap === "round" &&
      typeof r.stroke_width === "number" &&
      r.stroke_width >= 0.8 && r.stroke_width <= 2 &&
      r.asset_source === "self_drawn" &&
      Array.isArray(r.external_assets) &&
      r.external_assets.length === 0 &&
      r.css_vars && typeof r.css_vars["--lux-font-serif"] === "string" &&
      Array.isArray(r.buttons) && r.buttons.length > 0 &&
      r.buttons.every(function (b) {
        return b && typeof b.button_id === "string" &&
          b.glyph && Array.isArray(b.glyph.paths) &&
          b.glyph.paths.length > 0;
      }) &&
      Array.isArray(r.roles) && r.roles.length > 0;
  }
  async function call(method, args) {
    var res = await fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch", method: method, args: args || [] }),
    });
    return res.json().then(function (j) { return j && j.ok === true && "result" in j ? j.result : j; });
  }
  function glyphSvg(glyph, stroke) {
    var paths = glyph.paths.map(function (d) {
      return '<path d="' + d + '"/>';
    }).join("");
    return '<svg class="cockpit-lux-icon" viewBox="0 0 24 24" ' +
      'width="20" height="20" fill="none" stroke="currentColor" ' +
      'stroke-width="' + stroke + '" stroke-linecap="round" ' +
      'stroke-linejoin="round" aria-hidden="true">' + paths + "</svg>";
  }
  function wire(doc, cfg) {
    var wrap = doc.getElementById(cfg.target_id);
    if (!wrap) return null;
    Object.keys(cfg.css_vars).forEach(function (k) {
      wrap.style.setProperty(k, cfg.css_vars[k]);
    });
    var style = doc.createElement("style");
    style.id = "cockpit-body-typography-style";
    style.textContent =
      "#cockpit-control-room .cockpit-panel-buttons button{" +
      "font-family:var(--lux-font-serif);letter-spacing:.18em;" +
      "display:inline-flex;align-items:center;gap:8px}" +
      "#cockpit-control-room h1,#cockpit-control-room h2{" +
      "font-family:var(--lux-font-serif);" +
      "font-size:var(--lux-type-title-size);" +
      "letter-spacing:var(--lux-type-title-spacing);" +
      "line-height:var(--lux-type-title-leading)}" +
      "#cockpit-control-room h3,#cockpit-control-room h4{" +
      "font-family:var(--lux-font-serif);" +
      "font-size:var(--lux-type-heading-size);" +
      "letter-spacing:var(--lux-type-heading-spacing)}" +
      "#cockpit-control-room .cockpit-display{" +
      "font-family:var(--lux-font-serif);" +
      "font-size:var(--lux-type-display-size);" +
      "letter-spacing:var(--lux-type-display-spacing);" +
      "line-height:var(--lux-type-display-leading)}" +
      "#cockpit-control-room .cockpit-eyebrow{" +
      "letter-spacing:var(--lux-type-eyebrow-spacing);" +
      "text-transform:uppercase}" +
      "#cockpit-control-room .cockpit-numeral{" +
      "font-family:var(--lux-font-serif);" +
      "font-size:var(--lux-type-numeral-size)}" +
      "#cockpit-control-room .cockpit-button-panel{" +
      "font-family:var(--lux-font-sans);" +
      "font-size:var(--lux-type-body-size);" +
      "line-height:var(--lux-type-body-leading)}";
    wrap.appendChild(style);
    var done = 0;
    cfg.buttons.forEach(function (b) {
      var btn = doc.getElementById(b.button_id);
      if (!btn || btn.querySelector(".cockpit-lux-icon")) return;
      btn.insertAdjacentHTML("afterbegin",
        glyphSvg(b.glyph, cfg.stroke_width));
      done += 1;
    });
    wrap.setAttribute("data-body-typography", cfg.density);
    return { buttons_iconed: done };
  }
  async function boot() {
    try {
      var cfg = await call("cockpit_body_typography", []);
      if (!validCfg(cfg)) return;
      wire(document, cfg);
    } catch (e) { if (window.CockpitMountGuard) window.CockpitMountGuard.report("body_typography", false, e && e.message); }
  }
  if (typeof document !== "undefined") {
    if (document.readyState === "loading")
      document.addEventListener("DOMContentLoaded", boot);
    else boot();
  }
  if (typeof window !== "undefined")
    window.CockpitBodyTypography = { validCfg: validCfg, wire: wire };
})();
