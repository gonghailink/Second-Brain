/* Nexus Prime cockpit smart home: control home devices by speaking.
   First device: the TV. "关闭家里的电视" is recognized in the same input
   box (typed or smart voice) and answered with a glass control card in the
   middle chat stream: power, volume, mute, source, undo, in-card settings.
   Honesty boundary: this local prototype ships an EXAMPLE device only and
   never claims a real TV was controlled. Formal version: the user's TV is
   connected once (smart TV account / Matter / Home Assistant / infrared
   hub / HDMI-CEC, user-authorized, keys stay in the user layer) and the
   brain sends commands through the bus to that device node, then reads
   back real state. No connection = the card says so and teaches the path.
   price=null, nothing is sold. */
(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.NexusSmartHome = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  const HOME = { icon: '🏠', name: '智能家居', en: 'SMART HOME', accent: '#fbbf24',
    prompt: '想控制家里什么？比如「关闭客厅电视」「电视音量调大」',
    example: '关闭客厅电视' };

  /* Example device registry. Formal version replaces this with the user's
     own connected devices (user layer), never a shared household. */
  const EXAMPLE_TV = { id: 'living-tv', room: '客厅', name: '电视', type: 'tv',
    connected: true, example: true, online: true,
    power: true, volume: 32, muted: false, source: 'HDMI 1' };

  const SOURCES = ['HDMI 1', 'HDMI 2', 'HDMI 3', '电视直播', '投屏'];
  const DEFAULT_PREFS = { connectedExample: true, confirmOff: false, readback: true };

  const clean = s => String(s == null ? '' : s).trim()
    .replace(/[。！？!?，,；;：:]+$/g, '').replace(/\s+/g, ' ');
  const esc = s => String(s).replace(/[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clampVol = v => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));

  function normalizeState(s) {
    s = s || {};
    return {
      id: 'living-tv', room: typeof s.room === 'string' && s.room ? s.room : '客厅',
      name: '电视', type: 'tv', example: true,
      connected: s.connected !== false, online: s.online !== false,
      power: s.power !== false, volume: clampVol(s.volume == null ? 32 : s.volume),
      muted: s.muted === true,
      source: SOURCES.includes(s.source) ? s.source : 'HDMI 1'
    };
  }
  function normalizePrefs(p) {
    p = p || {};
    return {
      connectedExample: p.connectedExample !== false,
      confirmOff: p.confirmOff === true,
      readback: p.readback !== false
    };
  }
  /* Prefs mirror the function-page settings (nexus-func-settings.smarthome:
     [设备连接 示例设备/未连接, 关机确认 直接关闭/先确认, 状态回读 开/关])
     so the card settings and the function page never drift apart. */
  function prefsFromFuncSettings(funcSettings) {
    const v = funcSettings && Array.isArray(funcSettings.smarthome)
      ? funcSettings.smarthome : [];
    return normalizePrefs({
      connectedExample: v[0] !== 1, confirmOff: v[1] === 1, readback: v[2] !== 1
    });
  }
  function funcSettingsFromPrefs(funcSettings, prefs) {
    const out = (funcSettings && typeof funcSettings === 'object') ? { ...funcSettings } : {};
    const p = normalizePrefs(prefs);
    out.smarthome = [p.connectedExample ? 0 : 1, p.confirmOff ? 1 : 0, p.readback ? 0 : 1];
    return out;
  }

  /* Command parsing: only explicit home-device speech is claimed here;
     everything else falls through to music/video/map/my-brain. */
  function parseHomeCommand(raw) {
    const text = clean(raw);
    if (!text) return null;
    const roomM = text.match(/(客厅|卧室|书房|餐厅|儿童房)/);
    const room = roomM ? roomM[1] : '客厅';
    const base = { kind: 'home', device: 'tv', room, query: text, confidence: 0.95 };
    if (/^(智能家居|控制家里|家里设备|家居控制)$/.test(text)) {
      return { ...base, action: 'open', needsSlot: false };
    }
    if (!/电视|TV/i.test(text)) return null;
    let m;
    if (/(关闭|关掉|关上|关了|关机)/.test(text) && !/静音/.test(text)) {
      return { ...base, action: 'power_off' };
    }
    if (/(打开|开启|开机|开了)/.test(text)) return { ...base, action: 'power_on' };
    if (/^开/.test(text)) return { ...base, action: 'power_on' };
    if (/^关/.test(text)) return { ...base, action: 'power_off' };
    if (/(取消|解除).*静音|恢复声音/.test(text)) return { ...base, action: 'unmute' };
    if (/静音/.test(text)) return { ...base, action: 'mute' };
    m = text.match(/音量\s*(?:调到|调至|设为|到)\s*(\d{1,3})/);
    if (m) return { ...base, action: 'volume_set', value: clampVol(m[1]) };
    if (/音量.*(大|高|加)|大声点|声音大/.test(text)) return { ...base, action: 'volume_up' };
    if (/音量.*(小|低|减)|小声点|声音小/.test(text)) return { ...base, action: 'volume_down' };
    m = text.match(/(?:切到|换到|切换到|信号源)\s*(HDMI\s*[123]|电视直播|投屏)/i);
    if (m) {
      const src = m[1].toUpperCase().replace(/HDMI\s*([123])/, 'HDMI $1');
      return { ...base, action: 'source', value: SOURCES.includes(src) ? src : m[1] };
    }
    if (/(开着吗|状态|怎么样了|关了吗)/.test(text)) return { ...base, action: 'status' };
    if (/(暂停|播放|继续)/.test(text)) return { ...base, action: 'play_pause' };
    return { ...base, action: 'open' };
  }

  /* Apply a command to device state. Pure: returns the next state plus an
     honest verdict. Never pretends: not connected / offline / needs
     confirmation are explicit, and every power change carries an undo. */
  function applyCommand(stateIn, cmd, prefsIn, opts) {
    const prefs = normalizePrefs(prefsIn);
    const state = normalizeState(stateIn);
    state.connected = prefs.connectedExample && state.connected;
    opts = opts || {};
    const done = (next, message, extra) =>
      ({ ok: true, state: next, message, ...(extra || {}) });
    const fail = (reason, message) =>
      ({ ok: false, reason, state, message });
    if (!cmd || cmd.kind !== 'home') return fail('not_home', '这不是家居指令。');
    if (!state.connected) {
      return fail('not_connected', '还没连接电视，所以现在控制不了。');
    }
    if (!state.online) {
      return fail('offline', '电视不在线（示例状态），检查电视电源和网络后再试。');
    }
    const next = { ...state };
    switch (cmd.action) {
      case 'open':
      case 'status':
        return done(next, statusText(next));
      case 'power_off': {
        if (!state.power) return done(next, '电视本来就是关着的。', { already: true });
        if (prefs.confirmOff && !opts.confirmed) {
          return { ok: false, reason: 'needs_confirm', state,
            message: '要关闭' + state.room + '电视吗？', pending: cmd };
        }
        next.power = false;
        return done(next, '已关闭' + state.room + '电视（示例设备）。',
          { undo: { ...cmd, action: 'power_on' } });
      }
      case 'power_on': {
        if (state.power) return done(next, '电视本来就开着。', { already: true });
        next.power = true;
        return done(next, '已打开' + state.room + '电视（示例设备）。',
          { undo: { ...cmd, action: 'power_off' } });
      }
      case 'volume_up':
      case 'volume_down':
      case 'volume_set': {
        if (!state.power) return fail('power_off', '电视关着，先打开再调音量。');
        next.volume = cmd.action === 'volume_set' ? clampVol(cmd.value)
          : clampVol(state.volume + (cmd.action === 'volume_up' ? 5 : -5));
        next.muted = false;
        return done(next, '电视音量 ' + next.volume + '（示例设备）。');
      }
      case 'mute':
        if (!state.power) return fail('power_off', '电视关着，先打开再静音。');
        next.muted = true;
        return done(next, '电视已静音（示例设备）。');
      case 'unmute':
        next.muted = false;
        return done(next, '电视已恢复声音，音量 ' + next.volume + '（示例设备）。');
      case 'source':
        if (!state.power) return fail('power_off', '电视关着，先打开再切信号源。');
        next.source = SOURCES.includes(cmd.value) ? cmd.value : state.source;
        return done(next, '电视已切到 ' + next.source + '（示例设备）。');
      case 'play_pause':
        if (!state.power) return fail('power_off', '电视关着，先打开再播放。');
        return done(next, '已发送播放/暂停（示例设备）。');
      default:
        return done(next, statusText(next));
    }
  }

  function statusText(state) {
    const s = normalizeState(state);
    if (!s.connected) return '电视未连接。连接并授权一次后，说「关闭客厅电视」就能控制。';
    return s.room + '电视' + (s.power ? '开着' : '关着') +
      ' · 音量 ' + s.volume + (s.muted ? '（静音）' : '') +
      ' · ' + s.source + '（示例设备）';
  }

  function cssText() {
    return [
      '.tvBox{position:relative;margin-top:10px;height:118px;border-radius:14px;overflow:hidden;border:1px solid rgba(251,191,36,.5);background:radial-gradient(circle at 50% 42%,rgba(251,191,36,.34),transparent 58%),linear-gradient(150deg,#16102e,#0b1e3a 62%,#10233d);display:flex;align-items:center;justify-content:center}',
      '.tvScreen{text-align:center;color:#fff}',
      '.tvScreen .tvIco{font-size:54px;filter:drop-shadow(0 0 16px rgba(251,191,36,.95))}',
      '.tvScreen .tvState{display:block;margin-top:4px;font-weight:800;font-size:16px;text-shadow:0 1px 10px #000}',
      '.tvScreen .tvMeta{display:block;margin-top:2px;font-size:11.5px;color:#fde68a}',
      '.intentCard[data-power="off"] .tvBox{background:linear-gradient(150deg,#070b18,#0a1122);border-color:rgba(148,163,184,.4)}',
      '.intentCard[data-power="off"] .tvScreen .tvIco{filter:grayscale(1);opacity:.45}',
      '.intentCard[data-power="off"] .tvScreen .tvMeta{color:#94a3b8}',
      '.homeSet{display:none;margin-top:10px;padding-top:10px;border-top:1px solid rgba(251,191,36,.3);flex-wrap:wrap;gap:7px;align-items:center}',
      '.homeSet.open{display:flex}',
      '.homeSet .homeSetLab{font-size:11px;letter-spacing:.12em;color:#fcd34d;width:100%}',
      '.homeSet button{padding:7px 12px;border-radius:999px;border:1px solid var(--glass-edge,rgba(255,255,255,.35));background:var(--glass,rgba(255,255,255,.08));color:#fff;font:inherit;font-size:12.5px;cursor:pointer}',
      '.homeSet button.on{border-color:#fbbf24;background:rgba(251,191,36,.26);font-weight:700}',
      '.homeHow{margin-top:8px;font-size:12px;line-height:1.55;color:#fde68a}'
    ].join('\n');
  }

  /* Card inner HTML; intent_media wraps it in the glass intent card.
     view: {state, prefs, message, needsConfirm, undoLabel} */
  function cardInnerHTML(view) {
    view = view || {};
    const state = normalizeState(view.state);
    const prefs = normalizePrefs(view.prefs);
    state.connected = prefs.connectedExample && state.connected;
    const head = '<div class="intentHead"><span class="intentIco">' + HOME.icon + '</span>' +
      '<b>' + HOME.name + '</b><span class="intentEn">' + HOME.en + '</span>' +
      '<span class="intentTag">' + (state.connected ? '示例设备 · 未连真电视' : '未连接') + '</span></div>';
    if (!state.connected) {
      return head +
        '<div class="tvBox"><div class="tvScreen"><span class="tvIco">📺</span>' +
        '<span class="tvState">电视未连接</span>' +
        '<span class="tvMeta">现在控制不了，不冒充已控制</span></div></div>' +
        '<p class="homeHow">怎么接：电视接入智能家居（智能电视账号 / Matter / ' +
        'Home Assistant / 红外网关），在驾驶舱授权一次；以后打字或说话' +
        '「关闭客厅电视」就能关，状态会回读确认。钥匙存你的空间。</p>' +
        '<div class="intentBtns"><button data-home-act="connect" class="intentPlay">🔌 连接电视</button>' +
        '<button data-home-act="settings" aria-label="智能家居设置">⚙️ 设置</button>' +
        '<span class="intentState" role="status">' + esc(view.message || '未连接') + '</span></div>' +
        settingsHTML(prefs);
    }
    const powerLabel = state.power ? '开着' : '已关闭';
    const meta = state.room + '电视 · 音量 ' + state.volume +
      (state.muted ? '（静音）' : '') + ' · ' + state.source;
    let btns;
    if (view.needsConfirm) {
      btns = '<button data-home-act="confirm-off" class="intentPlay">确认关闭</button>' +
        '<button data-home-act="cancel-off">取消</button>';
    } else if (state.power) {
      btns = '<button data-home-act="power-off" class="intentPlay">⏻ 关闭电视</button>' +
        '<button data-home-act="volume-down" aria-label="音量减小">🔉 音量−</button>' +
        '<button data-home-act="volume-up" aria-label="音量调大">🔊 音量＋</button>' +
        '<button data-home-act="mute">' + (state.muted ? '🔊 取消静音' : '🔇 静音') + '</button>' +
        '<button data-home-act="source">信号源 ' + esc(state.source) + '</button>';
    } else {
      btns = '<button data-home-act="power-on" class="intentPlay">⏻ 重新打开</button>';
    }
    btns += '<button data-home-act="settings" aria-label="智能家居设置">⚙️ 设置</button>';
    return head +
      '<div class="tvBox"><div class="tvScreen"><span class="tvIco">📺</span>' +
      '<span class="tvState">' + powerLabel + '</span>' +
      '<span class="tvMeta">' + esc(meta) + '</span></div></div>' +
      '<div class="intentBtns">' + btns +
      '<span class="intentState" role="status">' +
      esc(view.message || statusText(state)) + '</span></div>' +
      '<div class="intentSub">示例设备演示控制；正式版连接你家电视后真控制、真回读状态。</div>' +
      settingsHTML(prefs);
  }

  function settingsHTML(prefs) {
    const p = normalizePrefs(prefs);
    const btn = (key, label, on) =>
      '<button data-home-pref="' + key + '" class="' + (on ? 'on' : '') +
      '" aria-pressed="' + on + '">' + label + ' ' + (on ? '开' : '关') + '</button>';
    return '<div class="homeSet" aria-label="智能家居设置">' +
      '<span class="homeSetLab">🏠 智能家居设置 SMART HOME</span>' +
      btn('connectedExample', '示例设备', p.connectedExample) +
      btn('confirmOff', '关机先确认', p.confirmOff) +
      btn('readback', '状态回读', p.readback) +
      '</div>';
  }

  function cardHTML(view) {
    const state = normalizeState(view && view.state);
    return '<div class="intentCard" data-intent="home" data-power="' +
      (state.power && state.connected ? 'on' : 'off') +
      '" style="--acc:' + HOME.accent + '">' + cardInnerHTML(view) + '</div>';
  }

  return { HOME, EXAMPLE_TV, SOURCES, DEFAULT_PREFS, normalizeState, normalizePrefs,
    prefsFromFuncSettings, funcSettingsFromPrefs, parseHomeCommand, applyCommand,
    statusText, cssText, cardInnerHTML, cardHTML };
});
