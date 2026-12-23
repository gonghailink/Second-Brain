// Luxury cockpit icon + typography client: thin-line icon
// set and serif wide-tracking type scale. Renders backend
// config only (cockpit_luxury_typography); tampered
// payloads rejected whole. Applies CSS variables to the
// root, hydrates [data-lux-icon] slots with inline SVG,
// and renders the specimen strip. price=null prototype,
// not deployed.
(function () {
  "use strict";
  var PATH_RE = /^[MLHVCSQTAZmlhvcsqtaz0-9 ,.\-]+$/;
  function validTypography(r) {
    return !!r && r.ok === true && r.price === null && r.purchasable === false &&
      r.grid === 24 && r.fill === "none" &&
      typeof r.stroke_width === "number" &&
      r.stroke_width >= 0.8 && r.stroke_width <= 2 &&
      Array.isArray(r.icons) && r.icon_count === r.icons.length &&
      r.icon_count >= 12 &&
      r.icons.every(function (i) {
        return i && typeof i.key === "string" && i.key.length > 0 &&
          typeof i.label_zh === "string" &&
          Array.isArray(i.paths) && i.paths.length > 0 &&
          i.paths.every(function (p) {
            return typeof p === "string" && PATH_RE.test(p) &&
              p.indexOf("<") === -1;
          });
      }) &&
      new Set(r.icons.map(function (i) { return i.key; })).size === r.icon_count &&
      Array.isArray(r.type_scale) && r.type_scale.length >= 6 &&
      r.type_scale.every(function (s) {
        return s && typeof s.role === "string" && s.size_px > 0 &&
          s.letter_spacing_em >= 0 && s.line_height > 1;
      }) &&
      !!r.css_vars && typeof r.css_vars === "object" &&
      typeof r.css_vars["--lux-font-serif"] === "string";
  }
  function iconSvg(icon, stroke) {
    var paths = icon.paths.map(function (p) {
      return '<path d="' + p + '"/>';
    }).join("");
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="' + stroke + '" stroke-linecap="round" ' +
      'stroke-linejoin="round" aria-hidden="true">' + paths + "</svg>";
  }
  function applyVars(cfg, root) {
    Object.keys(cfg.css_vars).forEach(function (k) {
      root.style.setProperty(k, cfg.css_vars[k]);
    });
  }
  function hydrate(cfg, doc) {
    var byKey = {};
    cfg.icons.forEach(function (i) { byKey[i.key] = i; });
    var slots = doc.querySelectorAll("[data-lux-icon]");
    var filled = 0;
    slots.forEach(function (el) {
      var icon = byKey[el.getAttribute("data-lux-icon")];
      if (!icon) return; // unknown slot stays empty, never faked
      el.innerHTML = iconSvg(icon, cfg.stroke_width);
      filled++;
    });
    return filled;
  }
  function mount(el, cfg) {
    if (!validTypography(cfg)) throw new Error("bad_typography_config");
    applyVars(cfg, document.documentElement);
    hydrate(cfg, document);
    var display = cfg.type_scale.filter(function (s) { return s.role === "display"; })[0];
    var eyebrow = cfg.type_scale.filter(function (s) { return s.role === "eyebrow"; })[0];
    el.innerHTML =
      '<div style="padding:28px 24px;color:var(--holo-mist-text)">' +
      '<div style="font-family:var(--lux-font-sans);font-size:' + eyebrow.size_px +
      'px;letter-spacing:' + eyebrow.letter_spacing_em + 'em;color:var(--holo-sky-soft)">NEXUS PRIME</div>' +
      '<div style="font-family:var(--lux-font-serif);font-size:' + display.size_px +
      'px;font-weight:' + display.weight + ';letter-spacing:' +
      display.letter_spacing_em + 'em;line-height:' + display.line_height +
      '">母舰驾驶舱</div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:18px;margin-top:20px">' +
      cfg.icons.map(function (i) {
        return '<span title="' + i.label_zh + '" style="display:inline-flex;' +
          'flex-direction:column;align-items:center;gap:6px;width:52px;' +
          'color:var(--holo-peri)"><span style="width:var(--lux-icon-size);' +
          'height:var(--lux-icon-size);display:block">' +
          iconSvg(i, cfg.stroke_width) + "</span>" +
          '<span style="font-size:11px;letter-spacing:.18em;color:var(--holo-slate-soft)">' +
          i.label_zh + "</span></span>";
      }).join("") + "</div></div>";
    return { icons: cfg.icon_count };
  }
  async function load(el) {
    var res = await fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch", method: "cockpit_luxury_typography", args: ["luxury"] }),
    });
    var result = await res.json();
    result = result && result.ok === true && "result" in result ? result.result : result;
    if (!res.ok || !validTypography(result)) throw new Error("bad_typography_response");
    return mount(el, result);
  }
  var api = { validTypography: validTypography, iconSvg: iconSvg, mount: mount, load: load };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.CockpitLuxuryTypography = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-luxury-typography");
      if (el) load(el).catch(function () { /* honest: no fake specimen on failure */ });
    });
  }
})();
