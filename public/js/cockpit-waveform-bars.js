// Waveform bars client: 16 bars beside reactor ring.
// Idle sine wave; cockpit-sound-cue pulses, cockpit:
// amplitude events drive heights. No own mic, no record.
// Tampered payload rejected whole. price=null.
(function () {
  "use strict";
  function valid(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) return false;
    if (r.layer_name !== "waveform_bars" || r.beside !== "reactor_ring") return false;
    if (r.target_id !== "cockpit-hologram-brain") return false;
    if (!r.bars || r.bars.count !== 16 || !Array.isArray(r.bars.bands)) return false;
    if (r.bars.bands.length !== 16 || r.bars.colorful !== true) return false;
    var d = r.drive;
    if (!d || d.own_mic !== false || d.record !== false || d.upload !== false) return false;
    if (typeof r.motion_enabled !== "boolean") return false;
    return Array.isArray(r.external_assets) && r.external_assets.length === 0;
  }
  function mount(doc, cfg) {
    if (!valid(cfg)) return null;
    var host = doc.getElementById(cfg.target_id);
    if (!host || host.getAttribute("data-waveform-bars")) return host;
    host.setAttribute("data-waveform-bars", cfg.density);
    if (getComputedStyle(host).position === "static") host.style.position = "relative";
    var canvas = doc.createElement("canvas");
    canvas.className = "cockpit-waveform-bars";
    canvas.setAttribute("aria-hidden", "true");
    var w = cfg.bars.count * (cfg.bars.width_px + cfg.bars.gap_px);
    canvas.width = w * 2; canvas.height = cfg.bars.max_height_px * 2;
    canvas.style.cssText = "position:absolute;left:50%;bottom:12px;" +
      "transform:translateX(-50%);width:" + w + "px;height:" +
      cfg.bars.max_height_px + "px;pointer-events:none;z-index:3;";
    host.appendChild(canvas);
    var ctx = canvas.getContext("2d");
    var levels = new Array(16).fill(0), peaks = new Array(16).fill(0);
    var peakAt = new Array(16).fill(0), cue = 0, amp = 0, ampAt = 0;
    doc.addEventListener(cfg.drive.cue_event, function () { cue = 1; });
    doc.addEventListener(cfg.drive.amplitude_event, function (e) {
      var v = e && e.detail && e.detail.amplitude;
      if (typeof v === "number" && v >= 0 && v <= 1) {
        amp = v; ampAt = performance.now();
      }
    });
    function draw(now) {
      var W = canvas.width, H = canvas.height, mid = H / 2;
      ctx.clearRect(0, 0, W, H);
      var stage = getComputedStyle(doc.documentElement)
        .getPropertyValue("--stage-color").trim();
      for (var i = 0; i < 16; i++) {
        var idle = cfg.motion_enabled
          ? cfg.drive.idle_amplitude *
            (0.5 + 0.5 * Math.sin(now / cfg.drive.idle_period_ms * 6.283 + i * 0.55))
          : cfg.drive.idle_amplitude * 0.5;
        var fresh = now - ampAt < 600 ? amp : 0;
        var target = Math.min(1, idle + cue * (0.35 + 0.4 * Math.sin(i * 1.3) ** 2)
          + fresh * (0.4 + 0.6 * Math.abs(Math.sin(i * 0.9))));
        var k = target > levels[i] ? 0.55 : 0.12; // fast attack slow release
        levels[i] += (target - levels[i]) * k;
        if (levels[i] >= peaks[i]) { peaks[i] = levels[i]; peakAt[i] = now; }
        else if (now - peakAt[i] > cfg.drive.peak_hold_ms)
          peaks[i] = Math.max(levels[i], peaks[i] - cfg.drive.peak_fall_per_s / 60);
        var bw = cfg.bars.width_px * 2, gap = cfg.bars.gap_px * 2;
        var x = i * (bw + gap), h = Math.max(cfg.bars.min_height_px * 2, levels[i] * H * 0.92);
        ctx.fillStyle = stage || cfg.bars.colors[i % 3];
        ctx.globalAlpha = 0.55 + 0.45 * levels[i];
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, mid - h / 2, bw, h, bw / 2);
        else ctx.rect(x, mid - h / 2, bw, h);
        ctx.fill();
        var py = mid - peaks[i] * H * 0.46;
        ctx.globalAlpha = 0.9;
        ctx.fillRect(x, py - 2, bw, 3);
        ctx.fillRect(x, H - py - 1, bw, 3);
      }
      ctx.globalAlpha = 1;
      cue *= 0.94;
      if (cfg.motion_enabled && !doc.hidden) requestAnimationFrame(draw);
    }
    draw(performance.now()); // static first frame sync; rAF continues in draw
    doc.addEventListener("visibilitychange", function () {
      if (!doc.hidden && cfg.motion_enabled) requestAnimationFrame(draw);
    });
    return host;
  }
  async function load(doc) {
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var res = await fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch",
        method: "cockpit_waveform_bars", args: ["luxury", true, reduced] }),
    });
    var cfg = await res.json();
    cfg = cfg && cfg.ok === true && "result" in cfg ? cfg.result : cfg;
    if (!valid(cfg)) return null;
    var host = mount(doc, cfg);
    if (host) return host;
    return new Promise(function (resolve) {
      var mo = new MutationObserver(function () {
        var h = mount(doc, cfg);
        if (h) { mo.disconnect(); resolve(h); }
      });
      mo.observe(doc.body, { childList: true, subtree: true });
      setTimeout(function () { mo.disconnect(); resolve(null); }, 15000);
    });
  }
  if (typeof document !== "undefined") {
    if (document.readyState === "loading")
      document.addEventListener("DOMContentLoaded", function () { load(document); });
    else load(document);
  }
  window.CockpitWaveformBars = { mount: mount, valid: valid };
})();
