// Boot sequence client: Jarvis-style power-on self-check —
// scan lines sweep the single face, systems report in one
// by one with typewriter labels, progress fills, stage
// color walks thinking -> speaking -> standby, overlay
// fades. Once per session, skippable (>=44px), reduced
// motion shows the finished check instantly. Backend config
// only (cockpit_boot_sequence); tampered payloads rejected
// whole; config failure never blocks the cockpit.
// price=null, not deployed.
(function () {
  "use strict";
  var EXPECTED_IDS = ["brain", "bus", "panel", "membership", "organs", "glow_brain", "reactor", "language"];
  function validBoot(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) return false;
    if (r.layer_name !== "boot_sequence" || r.target_id !== "cockpit-control-room") return false;
    if (r.mode !== "single_face" || r.side_columns !== 0) return false;
    if (!Array.isArray(r.lines) || r.line_count !== EXPECTED_IDS.length || r.lines.length !== EXPECTED_IDS.length) return false;
    for (var i = 0; i < r.lines.length; i++) {
      var l = r.lines[i];
      if (!l || l.id !== EXPECTED_IDS[i]) return false;
      if (typeof l.label_en !== "string" || !l.label_en) return false;
      if (typeof l.status_en !== "string" || !l.status_en) return false;
      if (!(l.at_ms >= 0)) return false;
      if (i > 0 && l.at_ms < r.lines[i - 1].at_ms) return false;
    }
    if (!(r.total_ms >= 0 && r.total_ms <= 8000)) return false;
    if (r.skip_button !== true || !(r.skip_min_px >= 44)) return false;
    if (r.once_per_session !== true || r.progress_bar !== true) return false;
    if (!Array.isArray(r.stage_walk) || r.stage_walk.length !== 3) return false;
    if (r.stage_walk[0].stage !== "thinking" || r.stage_walk[2].stage !== "standby") return false;
    return Array.isArray(r.external_assets) && r.external_assets.length === 0;
  }
  function stage(doc, name) {
    try { doc.dispatchEvent(new CustomEvent("cockpit:stage", { detail: { stage: name } })); } catch (e) { /* stage organ optional */ }
  }
  function mount(doc, cfg, storage) {
    if (!validBoot(cfg)) return null;
    var room = doc.getElementById(cfg.target_id);
    if (!room) return null;
    if (storage) {
      try {
        if (storage.getItem("cockpit-boot-done")) return "already-booted";
        storage.setItem("cockpit-boot-done", "1");
      } catch (e) { /* storage blocked: boot once anyway */ }
    }
    var overlay = doc.createElement("div");
    overlay.className = "cockpit-boot-overlay";
    overlay.setAttribute("role", "status");
    overlay.setAttribute("aria-live", "polite");
    overlay.style.cssText = "position:absolute;inset:0;z-index:90;display:flex;flex-direction:column;" +
      "align-items:center;justify-content:center;gap:10px;pointer-events:none;" +
      "background:radial-gradient(ellipse at center,rgba(2,12,20,.55),rgba(2,12,20,.88));" +
      "font-family:ui-monospace,Menlo,monospace;color:var(--holo-cyan-pale);";
    var title = doc.createElement("div");
    title.textContent = "NEXUS PRIME // SYSTEMS CHECK";
    title.style.cssText = "letter-spacing:.34em;font-size:13px;color:var(--holo-cyan);text-shadow:0 0 18px var(--holo-cyan);";
    overlay.appendChild(title);
    var list = doc.createElement("div");
    list.style.cssText = "min-width:min(420px,86vw);font-size:13px;line-height:1.9;";
    overlay.appendChild(list);
    var barWrap = doc.createElement("div");
    barWrap.style.cssText = "width:min(420px,86vw);height:4px;background:rgba(34,211,238,.18);border-radius:2px;overflow:hidden;";
    var bar = doc.createElement("div");
    bar.style.cssText = "height:100%;width:0;background:linear-gradient(90deg,var(--holo-cyan),var(--holo-gold));transition:width .25s ease;";
    barWrap.appendChild(bar);
    overlay.appendChild(barWrap);
    var greet = doc.createElement("div");
    greet.style.cssText = "letter-spacing:.18em;font-size:14px;color:var(--holo-gold-pale);min-height:1.4em;text-shadow:0 0 16px var(--holo-amber);";
    overlay.appendChild(greet);
    var skip = doc.createElement("button");
    skip.type = "button";
    skip.textContent = "Skip";
    skip.style.cssText = "pointer-events:auto;min-width:44px;min-height:44px;padding:0 18px;" +
      "background:transparent;border:1px solid rgba(34,211,238,.55);border-radius:999px;" +
      "color:var(--holo-cyan-pale);letter-spacing:.2em;cursor:pointer;";
    overlay.appendChild(skip);
    if (getComputedStyle(room).position === "static") room.style.position = "relative";
    room.appendChild(overlay);

    var timers = [], done = false;
    function finish() {
      if (done) return; done = true;
      timers.forEach(clearTimeout);
      stage(doc, "standby");
      overlay.style.transition = "opacity " + cfg.fade_out_ms + "ms ease";
      overlay.style.opacity = "0";
      setTimeout(function () { overlay.remove(); }, cfg.fade_out_ms + 30);
    }
    skip.addEventListener("click", finish);
    function showLine(line, idx) {
      var row = doc.createElement("div");
      row.style.cssText = "display:flex;justify-content:space-between;gap:16px;" +
        "text-shadow:0 0 10px rgba(34,211,238,.8);";
      var name = doc.createElement("span");
      var status = doc.createElement("span");
      status.style.color = "var(--holo-mint)";
      row.appendChild(name); row.appendChild(status);
      list.appendChild(row);
      var text = "> " + line.label_en;
      if (cfg.typewriter && cfg.motion_enabled) {
        var n = 0;
        var tick = setInterval(function () {
          n++; name.textContent = text.slice(0, n);
          if (n >= text.length) { clearInterval(tick); status.textContent = line.status_en; }
        }, 14);
        timers.push(tick);
      } else {
        name.textContent = text; status.textContent = line.status_en;
      }
      bar.style.width = Math.round(((idx + 1) / cfg.lines.length) * 100) + "%";
    }
    cfg.stage_walk.forEach(function (s) {
      timers.push(setTimeout(function () { stage(doc, s.stage); }, s.at_ms));
    });
    cfg.lines.forEach(function (line, idx) {
      timers.push(setTimeout(function () { showLine(line, idx); }, line.at_ms));
    });
    timers.push(setTimeout(function () { greet.textContent = cfg.greeting_en; },
      cfg.motion_enabled ? cfg.total_ms - 520 : 0));
    timers.push(setTimeout(finish, cfg.total_ms + 60));
    return "booting";
  }
  function load() {
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch", method: "cockpit_boot_sequence",
        args: ["luxury", true, !!reduced] }),
    }).then(function (r) { return r.json(); })
      .then(function (cfg) { cfg = cfg && cfg.ok === true && "result" in cfg ? cfg.result : cfg; mount(document, cfg, window.sessionStorage); })
      .catch(function (e) { if (window.CockpitMountGuard) window.CockpitMountGuard.report("boot_sequence", false, e && e.message); });
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = { validBoot: validBoot, mount: mount };
  } else if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", load);
  } else { load(); }
})();
