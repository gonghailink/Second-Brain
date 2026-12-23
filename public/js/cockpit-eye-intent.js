// Cockpit eye-intent client: reserved, default OFF.
// Gaze dwell selection, on-device recognition only, unified
// intent bus emission. Camera frames and gaze samples never
// upload — a detector without provable local processing is
// refused by name, never fallen back to a vendor cloud.
// Camera opens only after explicit switch-on plus grant;
// stop() ends all tracks. Confirm requires re-confirmation.
// price=null.
(function (global) {
  "use strict";
  var CATALOG = [
    ["gaze_dwell", "select"], ["blink_confirm", "confirm"],
    ["look_away", "cancel"], ["gaze_edge", "navigate"]
  ];
  var DWELL_DEFAULT = 800, DWELL_MIN = 600, DWELL_MAX = 2000;

  function parseEyeIntent(signal, opts) {
    opts = opts || {};
    function fail(reason) {
      return { ok: false, reason: reason, price: null };
    }
    if (opts.enabled !== true)
      return fail("eye_intent_disabled_default_off");
    if (opts.granted !== true)
      return fail("camera_grant_required");
    if (opts.localOnly !== true)
      return fail("upload_recognition_forbidden");
    var entry = null, i;
    for (i = 0; i < CATALOG.length; i++)
      if (CATALOG[i][0] === signal) entry = CATALOG[i];
    if (!entry) return fail("unknown_eye_signal");
    var threshold = opts.dwellThresholdMs === undefined
      ? DWELL_DEFAULT : opts.dwellThresholdMs;
    if (typeof threshold !== "number" || !isFinite(threshold) ||
        threshold < DWELL_MIN || threshold > DWELL_MAX)
      return fail("dwell_threshold_out_of_range");
    var dwell = opts.dwellMs === undefined ? 0 : opts.dwellMs;
    if (typeof dwell !== "number" || !isFinite(dwell) ||
        dwell < 0 || dwell > 10000)
      return fail("dwell_out_of_range");
    if (entry[0] === "gaze_dwell" && dwell < threshold)
      return fail("dwell_not_reached");
    return {
      ok: true, channel: "eye", signal: entry[0],
      intent: entry[1], dwell_ms: dwell,
      requires_confirm: entry[1] === "confirm",
      enabled: true,
      local_only: true, uploaded: false, price: null
    };
  }

  function classifyGazeSamples(samples, opts) {
    opts = opts || {};
    function fail(reason) {
      return { ok: false, reason: reason, price: null };
    }
    var threshold = opts.dwellThresholdMs === undefined
      ? DWELL_DEFAULT : opts.dwellThresholdMs;
    if (typeof threshold !== "number" || !isFinite(threshold) ||
        threshold < DWELL_MIN || threshold > DWELL_MAX)
      return fail("dwell_threshold_out_of_range");
    if (!Array.isArray(samples) || samples.length < 2)
      return fail("gaze_samples_required");
    var i, s, cx = 0, cy = 0;
    for (i = 0; i < samples.length; i++) {
      s = samples[i];
      if (!s || typeof s.x !== "number" ||
          typeof s.y !== "number" || typeof s.t !== "number" ||
          !isFinite(s.x) || !isFinite(s.y) || !isFinite(s.t) ||
          s.x < 0 || s.x > 1 || s.y < 0 || s.y > 1)
        return fail("gaze_sample_out_of_range");
      cx += s.x; cy += s.y;
    }
    cx /= samples.length; cy /= samples.length;
    var duration = samples[samples.length - 1].t - samples[0].t;
    if (duration < 0) return fail("gaze_time_reversed");
    var spread = 0;
    for (i = 0; i < samples.length; i++)
      spread = Math.max(spread, Math.hypot(
        samples[i].x - cx, samples[i].y - cy));
    if (spread > 0.12)
      return { signal: "look_away", dwell_ms: duration,
        progress: 0 };
    if (duration >= threshold)
      return { signal: "gaze_dwell", dwell_ms: duration,
        progress: 1 };
    return fail("dwell_not_reached");
  }

  function validEyeIntentFace(r) {
    if (!r || r.ok !== true || r.price !== null ||
        r.purchasable !== false) return false;
    if (r.reserved !== true || r.enabled_default !== false)
      return false;
    if (r.local_only !== true || r.uploaded !== false)
      return false;
    if (!Array.isArray(r.signals) ||
        r.signal_count !== r.signals.length) return false;
    return r.signals.every(function (e) {
      return e && typeof e.id === "string" && e.id &&
        typeof e.intent === "string" && e.intent &&
        typeof e.label_zh === "string" && e.label_zh;
    });
  }

  // Start local-only eye capture. Default off: opts.enabled
  // must be explicitly true (user switch) plus granted.
  function startLocalEye(opts) {
    opts = opts || {};
    function state(s, d) { if (opts.onState) opts.onState(s, d); }
    if (opts.enabled !== true) {
      state("disabled_default_off"); return null;
    }
    if (opts.granted !== true) {
      state("grant_required"); return null;
    }
    var detector = opts.detector || null;
    if (!detector || detector.processLocally !== true ||
        typeof detector.detect !== "function") {
      state("unsupported_local_only"); return null;
    }
    var md = opts.mediaDevices ||
      (global.navigator && global.navigator.mediaDevices);
    if (!md || typeof md.getUserMedia !== "function") {
      state("unsupported"); return null;
    }
    var stopped = false, stream = null;
    md.getUserMedia({ video: true, audio: false })
      .then(function (s) {
        if (stopped) {
          s.getTracks().forEach(function (t) { t.stop(); });
          return;
        }
        stream = s;
        state("watching_local");
        detector.detect(s, function (samples) {
          if (stopped) return;
          var c = classifyGazeSamples(samples, opts);
          if (!c.signal) return;
          var env = parseEyeIntent(c.signal, {
            enabled: true, granted: true, localOnly: true,
            dwellMs: c.dwell_ms,
            dwellThresholdMs: opts.dwellThresholdMs
          });
          if (env.ok && opts.onIntent) opts.onIntent(env);
        });
      })
      .catch(function (e) {
        state("error", (e && e.name) || "camera_failed");
      });
    return {
      stop: function () {
        stopped = true;
        if (stream) stream.getTracks().forEach(
          function (t) { t.stop(); });
        stream = null;
        state("stopped");
      }
    };
  }

  var api = {
    parseEyeIntent: parseEyeIntent,
    classifyGazeSamples: classifyGazeSamples,
    validEyeIntentFace: validEyeIntentFace,
    startLocalEye: startLocalEye
  };
  if (typeof module !== "undefined" && module.exports)
    module.exports = api;
  global.CockpitEyeIntent = api;
})(typeof window !== "undefined" ? window : globalThis);
