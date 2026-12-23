// Cockpit gesture-intent client: on-device recognition
// only, local landmark geometry, unified intent bus
// emission. Camera frames and landmarks never upload — a
// detector without provable local processing is refused
// by name, never fallen back to a vendor cloud. Camera
// opens only after explicit grant; stop() ends all tracks.
// Confirm-class intents require on-screen re-confirmation.
// price=null.
(function (global) {
  "use strict";
  var CATALOG = [
    ["pinch", "select"], ["open_palm", "cancel"],
    ["thumbs_up", "confirm"], ["swipe", "navigate"],
    ["two_hand_spread", "zoom"], ["fist_drag", "drag"]
  ];

  function parseGestureIntent(gesture, opts) {
    opts = opts || {};
    function fail(reason) {
      return { ok: false, reason: reason, price: null };
    }
    if (opts.granted !== true) return fail("camera_grant_required");
    if (opts.localOnly !== true)
      return fail("upload_recognition_forbidden");
    var entry = null, i;
    for (i = 0; i < CATALOG.length; i++)
      if (CATALOG[i][0] === gesture) entry = CATALOG[i];
    if (!entry) return fail("unknown_gesture");
    var confidence = opts.confidence === undefined
      ? 0.85 : opts.confidence;
    if (typeof confidence !== "number" ||
        !isFinite(confidence) || confidence < 0 || confidence > 1)
      return fail("confidence_out_of_range");
    if (confidence < 0.6) return fail("gesture_confidence_low");
    return {
      ok: true, channel: "gesture", gesture: entry[0],
      intent: entry[1], confidence: confidence,
      requires_confirm: entry[1] === "confirm",
      local_only: true, uploaded: false, price: null
    };
  }

  function classifyHandLandmarks(points) {
    function fail(reason) {
      return { ok: false, reason: reason, price: null };
    }
    if (!Array.isArray(points) || points.length !== 21)
      return fail("landmarks_required_21");
    var i, p;
    for (i = 0; i < 21; i++) {
      p = points[i];
      if (!p || typeof p.x !== "number" ||
          typeof p.y !== "number" || !isFinite(p.x) ||
          !isFinite(p.y) || p.x < -0.5 || p.x > 1.5 ||
          p.y < -0.5 || p.y > 1.5)
        return fail("landmark_out_of_range");
    }
    function dist(a, b) {
      return Math.hypot(points[a].x - points[b].x,
        points[a].y - points[b].y);
    }
    var palm = dist(0, 9);
    if (palm < 0.02) return fail("hand_too_small");
    function extended(tip, mcp) {
      return dist(tip, 0) > dist(mcp, 0) * 1.25;
    }
    var fingers = [extended(8, 5), extended(12, 9),
      extended(16, 13), extended(20, 17)];
    var open = fingers.filter(Boolean).length;
    var pinchGap = dist(4, 8) / palm;
    if (pinchGap < 0.35 && open >= 2)
      return { gesture: "pinch",
        confidence: Math.min(0.97, 1 - pinchGap) };
    if (open === 4)
      return { gesture: "open_palm", confidence: 0.92 };
    if (open === 0 && dist(4, 0) > palm * 1.3)
      return { gesture: "thumbs_up", confidence: 0.88 };
    if (open === 0)
      return { gesture: "fist_drag", confidence: 0.85 };
    return fail("gesture_unrecognized");
  }

  function validGestureIntentFace(r) {
    if (!r || r.ok !== true || r.price !== null ||
        r.purchasable !== false) return false;
    if (r.local_only !== true || r.uploaded !== false)
      return false;
    if (!Array.isArray(r.gestures) ||
        r.gesture_count !== r.gestures.length) return false;
    return r.gestures.every(function (g) {
      return g && typeof g.id === "string" && g.id &&
        typeof g.intent === "string" && g.intent &&
        typeof g.label_zh === "string" && g.label_zh;
    });
  }

  // Start local-only gesture capture. opts: {granted,
  // detector (local landmark detector with processLocally
  // === true), mediaDevices, onIntent, onState}. Frames go
  // to the detector on-device only; nothing is uploaded.
  function startLocalGesture(opts) {
    opts = opts || {};
    function state(s, d) { if (opts.onState) opts.onState(s, d); }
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
        detector.detect(s, function (landmarks) {
          if (stopped) return;
          var c = classifyHandLandmarks(landmarks);
          if (!c.gesture) return;
          var env = parseGestureIntent(c.gesture, {
            granted: true, localOnly: true,
            confidence: c.confidence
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
    parseGestureIntent: parseGestureIntent,
    classifyHandLandmarks: classifyHandLandmarks,
    validGestureIntentFace: validGestureIntentFace,
    startLocalGesture: startLocalGesture
  };
  if (typeof module !== "undefined" && module.exports)
    module.exports = api;
  global.CockpitGestureIntent = api;
})(typeof window !== "undefined" ? window : globalThis);
