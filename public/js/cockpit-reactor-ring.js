// Reactor ring client: segmented ring around the glowing
// brain, idle-breathing, voice-driven when user opts in.
// Mic: user gesture only, AnalyserNode local, no record,
// no upload. Tampered payload rejected whole. price=null.
(function () {
  "use strict";
  function valid(r) {
    if (!r || r.ok !== true || r.price !== null || r.purchasable !== false) return false;
    if (r.layer_name !== "reactor_ring" || r.center !== "glowing_brain") return false;
    if (r.target_id !== "cockpit-hologram-brain") return false;
    if (!r.ring || !(r.ring.segments >= 12) || r.ring.colorful !== true) return false;
    // Both dashed big circles outside the brain deleted
    // (helmsman 2026-12-24 02:21): ring must stay invisible.
    if (r.ring.visible !== false || r.ring.counter_ring !== false) return false;
    if (!Array.isArray(r.ring.colors) || r.ring.colors.length < 3) return false;
    var v = r.voice_drive;
    if (!v || v.opt_in_default !== false || !v.requires_user_gesture) return false;
    if (!v.local_only || v.record !== false || v.upload !== false) return false;
    if (!r.breath || !r.breath.idle || !(r.breath.period_ms > 0)) return false;
    if (typeof r.motion_enabled !== "boolean") return false;
    return Array.isArray(r.external_assets) && r.external_assets.length === 0;
  }
  function mount(doc, cfg) {
    if (!valid(cfg)) return null;
    var center = doc.getElementById(cfg.target_id);
    if (!center) return null;
    var host = center.querySelector(":scope > ." + cfg.host_class) || center;
    if (host.getAttribute("data-reactor-ring")) return host;
    host.setAttribute("data-reactor-ring", cfg.density);
    if (getComputedStyle(host).position === "static") host.style.position = "relative";
    // Ring deleted: no canvas, no dashed big circles.
    // Voice button stays for local-only voice drive.
    var canvas = null;
    if (cfg.ring.visible) {
      canvas = doc.createElement("canvas");
      canvas.className = "cockpit-reactor-ring";
      canvas.setAttribute("aria-hidden", "true");
      canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;" +
        "pointer-events:none;z-index:2;";
      host.appendChild(canvas);
    }
    var btn = doc.createElement("button");
    btn.type = "button"; btn.textContent = "🎙";
    btn.title = "Voice drive (local only)";
    btn.style.cssText = "position:absolute;right:10px;bottom:10px;z-index:45;" +
      "min-width:44px;min-height:44px;border-radius:50%;cursor:pointer;" +
      "background:rgba(8,20,32,.55);color:var(--holo-cyan);border:1px solid var(--holo-cyan);";
    host.appendChild(btn);
    var analyser = null, stream = null, amp = 0, cuePulse = 0;
    btn.addEventListener("click", function () {
      if (stream) { // toggle off, release mic at once
        stream.getTracks().forEach(function (t) { t.stop(); });
        stream = null; analyser = null; btn.style.opacity = ".65"; return;
      }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return;
      navigator.mediaDevices.getUserMedia({ audio: true }).then(function (s) {
        stream = s;
        var AC = window.AudioContext || window.webkitAudioContext;
        var ctx = new AC();
        analyser = ctx.createAnalyser();
        analyser.fftSize = cfg.voice_drive.analyser_fft_size;
        analyser.smoothingTimeConstant = cfg.voice_drive.smoothing;
        ctx.createMediaStreamSource(s).connect(analyser); // local only
        btn.style.opacity = "1";
      }).catch(function () { /* denied: idle breath continues */ });
    });
    doc.addEventListener("cockpit-sound-cue", function () { cuePulse = 1; });
    var ctx2 = canvas ? canvas.getContext("2d") : null, t0 = performance.now(), raf = 0;
    function frame(now) {
      if (!canvas || !ctx2) return; // ring deleted, nothing to draw
      var w = host.clientWidth, h = host.clientHeight;
      if (w > 0 && h > 0) {
        if (canvas.width !== w) { canvas.width = w; canvas.height = h; }
        var target = 0;
        if (analyser) {
          var data = new Uint8Array(analyser.frequencyBinCount);
          analyser.getByteTimeDomainData(data);
          var sum = 0;
          for (var i = 0; i < data.length; i++) { var d = (data[i] - 128) / 128; sum += d * d; }
          target = Math.min(1, Math.sqrt(sum / data.length) * 3.2);
        }
        cuePulse *= 0.94; target = Math.max(target, cuePulse * 0.7);
        var rate = target > amp ? 0.35 : 0.06; // attack/release
        amp += (target - amp) * rate;
        var t = (now - t0) / 1000;
        var breath = cfg.motion_enabled
          ? Math.sin(t * 2 * Math.PI * 1000 / cfg.breath.period_ms) : 0;
        var scale = 1 + breath * cfg.breath.scale_amplitude +
          amp * cfg.voice_drive.amplitude_to_scale;
        var glow = 0.45 + breath * cfg.breath.glow_amplitude * 0.4 +
          amp * cfg.voice_drive.amplitude_to_glow;
        var cx = w / 2, cy = h / 2;
        var R = Math.min(w, h) * cfg.ring.radius_ratio * scale;
        ctx2.clearRect(0, 0, w, h);
        var seg = cfg.ring.segments, lit = Math.round(seg * (0.35 + amp * 0.65));
        var rot = cfg.motion_enabled ? t * cfg.ring.rotation_deg_per_s : 0;
        for (var s2 = 0; s2 < seg; s2++) {
          var a0 = (s2 / seg) * Math.PI * 2 + rot * Math.PI / 180;
          var a1 = a0 + (Math.PI * 2 / seg) - cfg.ring.gap_deg * Math.PI / 180;
          ctx2.beginPath(); ctx2.arc(cx, cy, R, a0, a1);
          ctx2.strokeStyle = cfg.ring.colors[s2 % cfg.ring.colors.length];
          ctx2.globalAlpha = s2 < lit ? Math.min(1, glow) : 0.14;
          ctx2.lineWidth = cfg.ring.thickness_px * (1 + amp * 0.8);
          ctx2.shadowBlur = 14 * glow; ctx2.shadowColor = ctx2.strokeStyle;
          ctx2.stroke();
        }
        if (cfg.ring.counter_ring) {
          ctx2.beginPath(); ctx2.arc(cx, cy, R * 0.9, -rot * Math.PI / 90, -rot * Math.PI / 90 + Math.PI * 1.5);
          ctx2.strokeStyle = cfg.ring.colors[1]; ctx2.globalAlpha = 0.35 + amp * 0.4;
          ctx2.lineWidth = 2; ctx2.stroke();
        }
        ctx2.globalAlpha = 1; ctx2.shadowBlur = 0;
      }
      if (!doc.hidden) raf = requestAnimationFrame(frame);
      else raf = 0;
    }
    frame(performance.now()); // static first frame sync; rAF continues in frame
    doc.addEventListener("visibilitychange", function () {
      if (!doc.hidden && !raf) raf = requestAnimationFrame(frame);
    });
    return host;
  }
  async function load(doc) {
    var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var res = await fetch("/cockpit/api/call", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ column: "membership-switch", method: "cockpit_reactor_ring",
        args: ["luxury", true, reduced, false] }),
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
  window.CockpitReactorRing = { mount: mount, valid: valid };
})();
