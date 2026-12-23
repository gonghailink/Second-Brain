// Cockpit operation sounds (驾驶舱图纸 2026-12-16/17: 操作音效+状态透明).
// Short WebAudio tones for operation outcomes: click / success / error /
// notify. Honest rules: OFF by default, only a user toggle turns it on
// (browser autoplay policy + no surprise noise); tones are synthesized,
// no external audio files; play() while off, for an unknown kind, or
// without WebAudio is a silent no-op returning false — never throws,
// never fakes a played sound. Volume is capped low.
(function (global) {
  'use strict';

  var TONES = {
    click: [{ freq: 660, ms: 40 }],
    success: [{ freq: 660, ms: 70 }, { freq: 990, ms: 90 }],
    error: [{ freq: 220, ms: 140 }],
    notify: [{ freq: 880, ms: 70 }, { freq: 880, ms: 70 }],
  };
  var MAX_GAIN = 0.08;

  var enabled = false;
  var ctx = null;

  function tonePlan(kind) {
    var plan = TONES[kind];
    return plan ? plan.map(function (t) { return { freq: t.freq, ms: t.ms }; }) : null;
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

  function play(kind) {
    var plan = tonePlan(kind);
    if (!enabled || !plan || !ctx) return false;
    try {
      var at = ctx.currentTime || 0;
      plan.forEach(function (t) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.frequency.value = t.freq;
        gain.gain.value = MAX_GAIN;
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

  function mountToggle(el) {
    if (!el) return null;
    var doc = el.ownerDocument;
    var btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'cockpit-sound-toggle';
    btn.setAttribute('aria-pressed', 'false');
    btn.textContent = '操作音效：关';
    btn.addEventListener('click', function () {
      var on = setEnabled(!enabled);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.textContent = on ? '操作音效：开' : '操作音效：关';
      if (on) play('click');
    });
    el.appendChild(btn);
    return btn;
  }

  global.CockpitSounds = {
    TONES: TONES,
    MAX_GAIN: MAX_GAIN,
    tonePlan: tonePlan,
    setEnabled: setEnabled,
    isEnabled: isEnabled,
    play: play,
    mountToggle: mountToggle,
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
