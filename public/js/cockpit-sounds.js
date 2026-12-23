// Cockpit operation sounds (驾驶舱图纸 2026-12-16/17: 操作音效+状态透明).
// Short WebAudio tones for operation outcomes: click / success / error /
// notify. Honest rules: OFF by default, only a user toggle turns it on
// (browser autoplay policy + no surprise noise); tones are synthesized,
// no external audio files; play() while off, for an unknown kind, or
// without WebAudio is a silent no-op returning false — never throws,
// never fakes a played sound. Volume is capped low. Callers report
// real operation outcomes via outcome()/notify(); the on/off
// preference is remembered server-side (health get/set_sound_pref,
// own row) so it survives reload — a remembered ON still needs a
// user gesture before the browser lets audio actually sound.
(function (global) {
  'use strict';

  // Designed cue catalog mirrors cockpit-sound-design-core
  // (operation / ritual / notify), synthesized, no audio files.
  var CUES = {
    click: ['operation', [[660, 40, 0.04]]],
    toggle_on: ['operation', [[523, 60], [784, 80]]],
    toggle_off: ['operation', [[784, 60], [523, 80]]],
    success: ['operation', [[660, 70], [990, 90]]],
    error: ['operation', [[220, 140, 0.07]]],
    opening: ['ritual', [[262, 160], [392, 160], [523, 200], [784, 320, 0.08]]],
    lightup_switch: ['ritual', [[880, 90], [1175, 140]]],
    lightup_tier: ['ritual', [[523, 110], [659, 110], [784, 110], [1047, 260, 0.08]]],
    complete: ['ritual', [[784, 80], [988, 80], [1319, 160]]],
    notify: ['notify', [[880, 70], [880, 70]]],
    message: ['notify', [[1047, 60, 0.05], [1319, 90, 0.05]]],
    alert: ['notify', [[440, 120, 0.08], [440, 120, 0.08], [440, 180, 0.08]]],
  };
  var TONES = {};
  Object.keys(CUES).forEach(function (k) {
    TONES[k] = CUES[k][1].map(function (t) {
      return { freq: t[0], ms: t[1], gain: t[2] || 0.06 };
    });
  });
  var MAX_GAIN = 0.08;

  var enabled = false;
  var ctx = null;
  var volume = 40;
  var categories = { operation: true, ritual: true, notify: true };

  function tonePlan(kind) {
    var plan = TONES[kind];
    return plan ? plan.map(function (t) {
      return { freq: t.freq, ms: t.ms, gain: t.gain };
    }) : null;
  }

  function setEnabled(on, audioCtx) {
    enabled = on === true;
    if (audioCtx) ctx = audioCtx;
    if (enabled && !ctx) {
      var AC = global.AudioContext || global.webkitAudioContext;
      if (AC) { try { ctx = new AC(); } catch (e) { ctx = null; } }
    }
    if (enabled && ctx && ctx.state === 'suspended' && ctx.resume) ctx.resume();
    return enabled;
  }

  function isEnabled() { return enabled; }

  function setVolume(v) {
    if (typeof v !== 'number' || v % 1 !== 0 || v < 0 || v > 100) return false;
    volume = v; return true;
  }
  function setCategory(cat, on) {
    if (!(cat in categories) || typeof on !== 'boolean') return false;
    categories[cat] = on; return true;
  }
  function cueAllowed(kind) {
    return enabled && volume > 0 && !!CUES[kind] &&
      categories[CUES[kind][0]] === true;
  }

  function play(kind) {
    var plan = tonePlan(kind);
    if (!cueAllowed(kind) || !plan || !ctx) return false;
    try {
      var at = ctx.currentTime || 0;
      plan.forEach(function (t) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.frequency.value = t.freq;
        gain.gain.value = Math.min(MAX_GAIN, t.gain) * volume / 100;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(at);
        osc.stop(at + t.ms / 1000);
        at += t.ms / 1000 + 0.03;
      });
      return true;
    } catch (e) {
      return false;
    }
  }

  // Operation-outcome caller: success tone on resolve, error tone on
  // reject; value/rejection pass through untouched for the caller.
  function outcome(promise) {
    return Promise.resolve(promise).then(
      function (v) { play('success'); return v; },
      function (e) { play('error'); throw e; }
    );
  }

  function notify() { return play('notify'); }

  function callPref(fetchFn, method, args) {
    var f = fetchFn || (typeof fetch !== 'undefined' ? fetch : null);
    if (!f) return Promise.reject(new Error('no_fetch'));
    return f('/cockpit/api/call', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ column: 'health', method: method, args: args }),
    }).then(function (res) {
      return res.json().catch(function () { return null; }).then(function (data) {
        var r = data && data.result;
        if (!res.ok || !data || data.ok !== true || !r || r.ok !== true ||
            typeof r.sound_enabled !== 'boolean') {
          throw new Error('bad_sound_pref_response');
        }
        return r.sound_enabled;
      });
    });
  }

  // Load remembered preference; bad payload refuses whole, state
  // untouched (fail-closed, never guess sound on).
  function loadPref(fetchFn) {
    return callPref(fetchFn, 'get_sound_pref', []).then(function (on) {
      setEnabled(on);
      return on;
    });
  }

  function persistPref(on, fetchFn) {
    if (typeof on !== 'boolean') {
      return Promise.reject(new Error('bad_sound_pref'));
    }
    return callPref(fetchFn, 'set_sound_pref', [on]).then(function (saved) {
      if (saved !== on) throw new Error('bad_sound_pref_response');
      return saved;
    });
  }

  function mountToggle(el, fetchFn) {
    if (!el) return null;
    var doc = el.ownerDocument;
    var btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'cockpit-sound-toggle';
    btn.setAttribute('aria-pressed', 'false');
    btn.textContent = '操作音效：关';
    function paint(on) {
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.textContent = on ? '操作音效：开' : '操作音效：关';
    }
    btn.addEventListener('click', function () {
      var prev = enabled;
      var on = setEnabled(!enabled);
      paint(on);
      if (on) play('click');
      // Persist server-side; failure reverts the toggle honestly
      // instead of pretending the preference was remembered.
      persistPref(on, fetchFn).catch(function () {
        setEnabled(prev);
        paint(prev);
      });
    });
    el.appendChild(btn);
    // Remembered preference arms the toggle on load (audio itself
    // still waits for a user gesture per autoplay policy).
    loadPref(fetchFn).then(paint).catch(function () { paint(enabled); });
    return btn;
  }

  global.CockpitSounds = {
    TONES: TONES,
    MAX_GAIN: MAX_GAIN,
    tonePlan: tonePlan,
    setEnabled: setEnabled,
    isEnabled: isEnabled,
    play: play,
    outcome: outcome,
    notify: notify,
    loadPref: loadPref,
    persistPref: persistPref,
    mountToggle: mountToggle,
    CUES: CUES,
    setVolume: setVolume,
    setCategory: setCategory,
    cueAllowed: cueAllowed,
  };

  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('DOMContentLoaded', function () {
      var host = document.getElementById('cockpit-sounds');
      if (host && !host.childNodes.length) mountToggle(host);
      // Column entries click only when the user turned sounds on.
      document.querySelectorAll('[data-column-entry]').forEach(function (b) {
        b.addEventListener('click', function () { play('click'); });
      });
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
