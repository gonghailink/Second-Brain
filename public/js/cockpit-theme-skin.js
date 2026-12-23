// Cockpit theme skin client: applies the backend palette
// (theme_skin_face) as CSS variables on the document root.
// Locked luxury skins render as named locked chips, never
// applied; tampered payloads rejected. price=null.
(function () {
  "use strict";
  var VAR_KEYS = ["--cockpit-bg", "--cockpit-surface", "--cockpit-accent",
    "--cockpit-accent-2", "--cockpit-text", "--cockpit-border", "--cockpit-glow"];
  function validVars(v) {
    return !!v && VAR_KEYS.every(function (k) {
      return typeof v[k] === "string" && v[k].length > 0 && v[k].length <= 40 &&
        !/[;{}<>]/.test(v[k]);
    });
  }
  function validSkinFace(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) return false;
    if (!Array.isArray(r.skins) || r.skin_count !== r.skins.length) return false;
    if (r.luxury_count !== r.skins.filter(function (s) { return s.luxury; }).length) return false;
    if (typeof r.luxury_unlocked !== "boolean") return false;
    var currents = r.skins.filter(function (s) { return s.is_current; });
    if (currents.length !== 1 || currents[0].key !== r.current_skin) return false;
    if (currents[0].locked) return false;
    return r.skins.every(function (s) {
      return s && typeof s.key === "string" && typeof s.name_zh === "string" &&
        typeof s.luxury === "boolean" && typeof s.locked === "boolean" &&
        (!s.luxury || s.locked === !r.luxury_unlocked) && validVars(s.vars);
    });
  }
  function applySkin(face, root) {
    if (!validSkinFace(face)) return false;
    var current = face.skins.filter(function (s) { return s.is_current; })[0];
    VAR_KEYS.forEach(function (k) { root.style.setProperty(k, current.vars[k]); });
    root.setAttribute("data-theme-skin", current.key);
    return true;
  }
  function render(el, face) {
    if (!validSkinFace(face)) return false;
    applySkin(face, document.documentElement);
    el.innerHTML = "";
    var title = document.createElement("div");
    title.textContent = "主题皮肤 · " + face.current_skin_zh;
    title.style.cssText = "color:var(--cockpit-text);font-weight:600;padding:12px 16px 4px";
    el.appendChild(title);
    var row = document.createElement("div");
    row.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;padding:8px 16px 14px";
    face.skins.forEach(function (s) {
      var chip = document.createElement("span");
      chip.textContent = s.name_zh + (s.locked ? " 🔒" : s.is_current ? " ●" : "");
      chip.style.cssText = "border:1px solid " + s.vars["--cockpit-border"] +
        ";color:" + s.vars["--cockpit-accent"] + ";background:" + s.vars["--cockpit-surface"] +
        ";border-radius:999px;padding:4px 12px;font-size:13px" +
        (s.is_current ? ";box-shadow:0 0 12px " + s.vars["--cockpit-glow"] : "") +
        (s.locked ? ";opacity:0.55" : "");
      row.appendChild(chip);
    });
    el.appendChild(row);
    return true;
  }
  async function load(el) {
    var res = await fetch("/api/cockpit-ui", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch", method: "theme_skin_face", args: [] }),
    });
    var result = await res.json();
    if (!res.ok || !validSkinFace(result)) throw new Error("bad_theme_skin_response");
    return render(el, result);
  }
  var api = { validSkinFace: validSkinFace, validVars: validVars, applySkin: applySkin, render: render, load: load };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (typeof window !== "undefined") {
    window.CockpitThemeSkin = api;
    document.addEventListener("DOMContentLoaded", function () {
      var el = document.getElementById("cockpit-theme-skin");
      if (el) load(el).catch(function () { /* honest: no fake skin on failure */ });
    });
  }
})();
