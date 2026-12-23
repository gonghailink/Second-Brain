// Cockpit dual avatars + sound wave (驾驶舱图纸 2026-12-16: 双头像/声波).
// Two seats (DeepRhys 指挥官 / 六弟 副指挥官) each get an avatar card
// with a sound-wave strip. The wave is a STATE display, not decoration:
// it animates only on a fresh, sourced presence signal that says the
// seat is working and names the activity. No signal, a stale signal
// (>15 min), or a malformed one renders flat with 状态待信号 — the
// avatar never fakes "努力工作中". True signals come from the
// collab-chat/presence backend (entry_events metadata, session
// scoped) via refreshPresence(); production is 2-min polling, not
// realtime. Bad payloads mount honestly pending. No secret.
(function (global) {
  'use strict';

  var SEATS = [
    { id: 'deeprhys', name: 'DeepRhys', role_zh: '指挥官', initial: 'D' },
    { id: 'liudi', name: '六弟', role_zh: '副指挥官', initial: '六' },
  ];
  var STALE_MS = 15 * 60 * 1000;
  var BAR_COUNT = 12;

  // A presence signal counts only complete: known seat, state
  // working|idle, activity text (working), parseable updated_at,
  // and a source. Anything less is pending, not a guess.
  function presenceView(seat, signal, now) {
    var pending = {
      seat: seat.id, name: seat.name, role_zh: seat.role_zh, initial: seat.initial,
      state: 'pending', label: '状态待信号', activity: '', wave: 'flat', fresh: false,
    };
    if (!signal || typeof signal !== 'object') return pending;
    if (signal.seat !== seat.id) return pending;
    if (signal.state !== 'working' && signal.state !== 'idle') return pending;
    if (!signal.source || typeof signal.source !== 'string') return pending;
    var t = new Date(signal.updated_at).getTime();
    if (!isFinite(t)) return pending;
    var nowMs = (now instanceof Date ? now : new Date(now || Date.now())).getTime();
    if (!isFinite(nowMs) || nowMs - t > STALE_MS || t - nowMs > STALE_MS) {
      pending.state = 'stale';
      pending.label = '信号已过期';
      return pending;
    }
    if (signal.state === 'working') {
      var activity = typeof signal.activity === 'string' ? signal.activity.trim() : '';
      if (!activity) return pending;
      return {
        seat: seat.id, name: seat.name, role_zh: seat.role_zh, initial: seat.initial,
        state: 'working', label: '工作中', activity: activity, wave: 'animated',
        fresh: true, source: signal.source, updated_at: signal.updated_at,
      };
    }
    return {
      seat: seat.id, name: seat.name, role_zh: seat.role_zh, initial: seat.initial,
      state: 'idle', label: '空闲', activity: '', wave: 'flat',
      fresh: true, source: signal.source, updated_at: signal.updated_at,
    };
  }

  function avatarsView(signals, now) {
    var bySeat = {};
    (Array.isArray(signals) ? signals : []).forEach(function (s) {
      if (s && typeof s === 'object' && s.seat) bySeat[s.seat] = s;
    });
    return SEATS.map(function (seat) { return presenceView(seat, bySeat[seat.id], now); });
  }

  function mount(el, signals, opts) {
    if (!el) return null;
    opts = opts || {};
    var views = avatarsView(signals, opts.now);
    var doc = el.ownerDocument;
    el.textContent = '';
    views.forEach(function (v) {
      var card = doc.createElement('div');
      card.className = 'cockpit-avatar-card is-' + v.state;
      card.setAttribute('data-seat', v.seat);
      var face = doc.createElement('span');
      face.className = 'cockpit-avatar-face';
      face.setAttribute('aria-hidden', 'true');
      face.textContent = v.initial;
      card.appendChild(face);
      var meta = doc.createElement('span');
      meta.className = 'cockpit-avatar-meta';
      var name = doc.createElement('span');
      name.className = 'cockpit-avatar-name';
      name.textContent = v.name + ' · ' + v.role_zh;
      meta.appendChild(name);
      var status = doc.createElement('span');
      status.className = 'cockpit-avatar-status';
      status.textContent = v.activity ? v.label + '：' + v.activity : v.label;
      if (v.fresh && v.source) status.title = v.source + ' · ' + v.updated_at;
      meta.appendChild(status);
      card.appendChild(meta);
      var wave = doc.createElement('span');
      wave.className = 'cockpit-avatar-wave is-' + v.wave;
      wave.setAttribute('aria-hidden', 'true');
      for (var i = 0; i < BAR_COUNT; i++) {
        var bar = doc.createElement('i');
        bar.style.animationDelay = (i * 90) + 'ms';
        wave.appendChild(bar);
      }
      card.appendChild(wave);
      el.appendChild(card);
    });
    return views;
  }

  // Fetch true signals same-origin and re-mount. Fail-closed: any
  // transport/HTTP/shape failure mounts pending, never fake working.
  function refreshPresence(el, fetchFn) {
    var f = fetchFn || (typeof fetch !== 'undefined' ? fetch : null);
    if (!el || !f) { if (el) mount(el, []); return Promise.resolve(null); }
    return f('/cockpit/api/call', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ column: "collab-chat", method: "presence", args: [] }),
    }).then(function (r) {
      if (!r || !r.ok) throw new Error('presence_http');
      return r.json();
    }).then(function (d) {
      var result = d && d.result;
      if (!result || !Array.isArray(result.signals)) throw new Error('presence_shape');
      var known = { deeprhys: 1, liudi: 1 };
      for (var i = 0; i < result.signals.length; i++) {
        var sig = result.signals[i];
        if (!sig || !known[sig.seat] || sig.state !== 'working' ||
            !sig.activity || !sig.source || !sig.updated_at) {
          throw new Error('presence_signal_shape');
        }
      }
      return mount(el, result.signals);
    }).catch(function () { return mount(el, []); });
  }

  global.CockpitAvatars = {
    SEATS: SEATS,
    STALE_MS: STALE_MS,
    BAR_COUNT: BAR_COUNT,
    presenceView: presenceView,
    avatarsView: avatarsView,
    mount: mount,
    refreshPresence: refreshPresence,
  };

  // Auto-mount honestly pending when the host exists; a presence
  // caller re-mounts with real signals. Never invents a state.
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('DOMContentLoaded', function () {
      var host = document.getElementById('cockpit-avatars');
      if (host && !host.childNodes.length) { mount(host, []); refreshPresence(host); }
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
