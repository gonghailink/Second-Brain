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
  function named(layer, ok, reason) {
    return (ok ? "mounted:" : "mount_failed:") + layer +
      (ok ? "" : ":" + (reason || "unknown"));
  }
  function report(layer, ok, reason) {
    if (!layer) return;
    reports[layer] = { ok: !!ok, reason: reason || "" };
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
    return { mounted: mounted, failed: failed, missing: missing,
      layer_count: layers.length, silent: false };
  }
  function audit() {
    if (audited) return;
    audited = true;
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
      return orig(method, args).then(function (cfg) {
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
  window.CockpitMountGuard = { report: report, status: status, audit: audit };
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
