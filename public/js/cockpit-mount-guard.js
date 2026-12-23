// Cockpit mount guard client (各层挂载守卫): a layer that
// fails to mount is NAMED, never silent. Wraps cockpitCall
// so config-booted layers report by method, exposes
// CockpitMountGuard.report(layer, ok, reason) for the rest,
// and at the deadline audits all 28 layers: failures and
// missing reports go to named state by name, a badge in
// the control room, and a cockpit:mount-guard event.
// Never blocks the cockpit. price=null.
(function () {
  if (typeof window === "undefined") return;
  if (window.CockpitMountGuard) return;
  var reports = {};
  var methodToLayer = {};
  var layers = [];
  var deadlineMs = 6000;
  var audited = false;
  var pending = {}; // method results before registry lands
  var fallbackMounted = {};
  var sharedFallback = false;
  // Every registered layer maps to a nebula fallback kind:
  // config failure / mount rejection / missing report all
  // mount fallback behind the particle brain, never dark.
  var FALLBACK_KIND = {
    glow_brain: "hologram-brain", body_backdrop: "deep-space",
    deep_space: "deep-space", luxury_frame: "luxury-frame",
    body_frame: "luxury-frame", hologram_starmap: "knowledge-starmap",
    knowledge_starmap: "knowledge-starmap", body_starmap: "knowledge-starmap"
  };
  function mountFallback(layer) {
    if (!layer || fallbackMounted[layer]) return !!fallbackMounted[layer];
    var room = document.getElementById("cockpit-control-room");
    var fb = window.CockpitNebulaFallback;
    if (!room || !fb || typeof fb.mount !== "function") return false;
    var kind = FALLBACK_KIND[layer] || "starfield";
    // Physical mount once only: every other down layer
    // shares the single canvas (named, not stacked).
    if (!sharedFallback) {
      try { fb.mount(room, kind); } catch (e) { return false; }
      sharedFallback = true;
      room.setAttribute("data-mount-fallback-stack", "1");
    }
    fallbackMounted[layer] = kind;
    room.setAttribute("data-mount-fallback",
      Object.keys(fallbackMounted).join(","));
    return true;
  }
  function named(layer, ok, reason) {
    return (ok ? "mounted:" : "mount_failed:") + layer +
      (ok ? "" : ":" + (reason || "unknown"));
  }
  function report(layer, ok, reason) {
    if (!layer) return;
    var fb = !ok ? mountFallback(layer) : false;
    reports[layer] = { ok: !!ok, reason: reason || "", fallback: fb };
    if (!ok && window.__cockpitNameError)
      window.__cockpitNameError("mount_guard",
        named(layer, false, reason));
  }
  function status() {
    var mounted = [], failed = [], missing = [];
    layers.forEach(function (l) {
      var r = reports[l.layer];
      if (r && r.ok) mounted.push(l.layer);
      else if (r) failed.push(named(l.layer, false, r.reason));
      else missing.push("mount_missing:" + l.layer + ":no_report_by_deadline");
    });
    var fbList = Object.keys(fallbackMounted).map(function (l) {
      return "fallback_mounted:" + l;
    });
    return { mounted: mounted, failed: failed, missing: missing,
      fallback_mounted: fbList,
      never_dark: failed.length + missing.length === 0 ||
        fbList.length + missing.length >= failed.length + missing.length,
      layer_count: layers.length, silent: false };
  }
  function audit() {
    if (audited) return;
    audited = true;
    // Missing report by deadline: fallback mounts too.
    layers.forEach(function (l) {
      var r = reports[l.layer];
      if (!r || (!r.ok && !r.fallback)) {
        var fb = mountFallback(l.layer);
        if (r && fb) r.fallback = true;
      }
    });
    var s = status();
    s.failed.concat(s.missing).forEach(function (n) {
      if (window.__cockpitNameError)
        window.__cockpitNameError("mount_guard", n);
    });
    var down = s.failed.concat(s.missing);
    var room = document.getElementById("cockpit-control-room");
    if (room) {
      room.setAttribute("data-mount-guard",
        down.length ? "down:" + down.length : "all_mounted");
      if (down.length) {
        var badge = document.createElement("div");
        badge.className = "cockpit-mount-guard-badge";
        badge.setAttribute("role", "status");
        // Facade clean: debug copy stays in named state,
        // data attributes and events, never painted on face.
        badge.setAttribute("data-debug-copy", "hidden");
        badge.style.cssText = "position:absolute;width:1px;height:1px;" +
          "overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;" +
          "pointer-events:none;opacity:0";
        badge.textContent = "Layers not mounted: " +
          down.map(function (n) { return n.split(":")[1]; }).join(", ");
        room.appendChild(badge);
      }
    }
    try {
      document.dispatchEvent(new CustomEvent("cockpit:mount-guard",
        { detail: s }));
    } catch (e) { /* event optional; badge+state already named */ }
  }
  // Wrap the shared config caller: success/failure per
  // method becomes a named mount report for its layer.
  var orig = window.cockpitCall;
  if (typeof orig === "function") {
    window.cockpitCall = function (method, args) {
      // Forward every argument: stripping trailing params
      // would report mounted on a call that never ran whole.
      return orig.apply(null, arguments).then(function (cfg) {
        var layer = methodToLayer[method];
        var ok = !!(cfg && cfg.ok !== false);
        var why = cfg && cfg.ok === false ? (cfg.reason || "config_rejected") : "";
        if (layer) report(layer, ok, why);
        else pending[method] = { ok: ok, reason: why };
        return cfg;
      }, function (e) {
        var layer = methodToLayer[method];
        if (layer) report(layer, false, e && e.message);
        else pending[method] = { ok: false, reason: e && e.message };
        throw e;
      });
    };
  }
  window.CockpitMountGuard = { report: report, status: status, audit: audit,
    mountFallback: mountFallback };
  function boot() {
    var call = orig;
    var start = function () { setTimeout(audit, deadlineMs); };
    if (typeof call !== "function") {
      report("mount_guard", false, "cockpit_call_undefined");
      start();
      return;
    }
    call("cockpit_mount_guard", []).then(function (cfg) {
      if (!cfg || cfg.ok !== true || cfg.silent !== false ||
          !cfg.fallback || cfg.fallback.never_dark !== true ||
          cfg.fallback.max_stacked !== 1 ||
          cfg.fallback.shared_single_canvas !== true ||
          cfg.fallback.washed_white !== false ||
          cfg.fallback.on_failure !== true || cfg.fallback.on_missing !== true ||
          !Array.isArray(cfg.layers) || cfg.layers.length !== 28) {
        report("mount_guard", false, "guard_config_rejected");
        start();
        return;
      }
      layers = cfg.layers;
      deadlineMs = cfg.deadline_ms || deadlineMs;
      layers.forEach(function (l) {
        if (l.method) methodToLayer[l.method] = l.layer;
        var p = l.method && pending[l.method];
        if (p) report(l.layer, p.ok, p.reason);
      });
      start();
    }).catch(function (e) {
      report("mount_guard", false, e && e.message);
      start();
    });
  }
  if (document.readyState === "loading")
    document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
