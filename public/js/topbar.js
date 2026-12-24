/* 顶栏代码件（驾驶舱移动面，2026-12-24）
 * 来源：双端原型顶栏抽出（掌舵人 18:20-18:30 定版）：
 *       顶栏正中🧠Nexus Prime中心，后接时间日期+地理位置+天气，
 *       全部可由用户在设置里自设（中心名可改、城市可选、
 *       中心名/位置/时间/天气四开关默认全开各可隐藏）；
 *       默认🧠Nexus Prime中心 + 美国纽约时间天气。
 *       标题独占中栏真居中（时钟在右栏，不把标题挤偏）。
 * 口径：城市决定时区（时间日期真算）与天气城市；
 *       天气现为示例数据明标，正式版接天气源，不冒充实时。
 *       偏好键与原型一致：nexus-center-name / nexus-location /
 *       nexus-show-center|location|time|weather，
 *       正式版服务端偏好，本件只收 storage 适配器。
 * 仓内落点（主席亲推时）：public/js/topbar.js，宿主前置
 *       #topBar + #centerName + #clockInfo + 设置件
 *       （#centerNameInput/#locSelect/#locNote/.topShowBtn），
 *       cssText() 规则并入主样式。
 * 只管顶栏，不碰星星/大脑/栏目/聊天/输入任何元素。 */
(function (global) {
  'use strict';
  var DEFAULT_CENTER = 'Nexus Prime中心';
  var DEFAULT_LOCATION = 'newyork'; /* 默认美国纽约 */
  var CENTER_MAX = 24;
  var SHOW_KEYS = ['center', 'location', 'time', 'weather'];
  var KEYS = { centerName: 'nexus-center-name', location: 'nexus-location' };
  function showKey(k) { return 'nexus-show-' + k; }

  /* 城市表：tz 决定时间日期，wx/temp 为示例天气（正式版天气源替换）。 */
  var LOCS = {
    auto: { city: '本机', tz: null, wx: '🌤️', temp: '--°' },
    shanghai: { city: '上海', tz: 'Asia/Shanghai', wx: '🌤️', temp: '9°' },
    beijing: { city: '北京', tz: 'Asia/Shanghai', wx: '☀️', temp: '2°' },
    hongkong: { city: '香港', tz: 'Asia/Hong_Kong', wx: '⛅', temp: '19°' },
    taipei: { city: '台北', tz: 'Asia/Taipei', wx: '🌦️', temp: '17°' },
    tokyo: { city: '东京', tz: 'Asia/Tokyo', wx: '☀️', temp: '7°' },
    singapore: { city: '新加坡', tz: 'Asia/Singapore', wx: '🌦️', temp: '29°' },
    london: { city: '伦敦', tz: 'Europe/London', wx: '🌧️', temp: '6°' },
    newyork: { city: '纽约', tz: 'America/New_York', wx: '❄️', temp: '-1°' },
    losangeles: { city: '洛杉矶', tz: 'America/Los_Angeles', wx: '☀️', temp: '18°' },
    sydney: { city: '悉尼', tz: 'Australia/Sydney', wx: '☀️', temp: '26°' }
  };

  function normalizeCenter(v) {
    var s = (v == null ? '' : String(v)).trim().slice(0, CENTER_MAX);
    return s || DEFAULT_CENTER; /* 清空恢复默认 */
  }
  function normalizeLocation(v) { return LOCS[v] ? v : DEFAULT_LOCATION; }
  function normalizeShow(v) {
    var out = {};
    SHOW_KEYS.forEach(function (k) { out[k] = !v || v[k] !== false; }); /* 默认全开 */
    return out;
  }
  function normalizeState(s) {
    s = s || {};
    return { centerName: normalizeCenter(s.centerName),
             location: normalizeLocation(s.location),
             show: normalizeShow(s.show) };
  }

  /* 纯计算：状态 + 时刻 -> 顶栏各段。localTz 仅 auto 时用，缺省取本机。 */
  function compute(state, now, localTz) {
    var st = normalizeState(state);
    var loc = LOCS[st.location];
    var tz = loc.tz || localTz ||
      (typeof Intl !== 'undefined' && Intl.DateTimeFormat().resolvedOptions().timeZone) || 'UTC';
    var when = now instanceof Date ? now : new Date(now == null ? Date.now() : now);
    var time = new Intl.DateTimeFormat('zh-CN',
      { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false }).format(when);
    var parts = {};
    new Intl.DateTimeFormat('zh-CN', { timeZone: tz, month: 'numeric', day: 'numeric', weekday: 'short' })
      .formatToParts(when).forEach(function (p) { parts[p.type] = p.value; });
    var segs = [], htmlSegs = [];
    if (st.show.time) {
      segs.push(time + ' ' + parts.month + '月' + parts.day + '日 ' + parts.weekday);
      htmlSegs.push('<b>' + time + '</b> ' + parts.month + '月' + parts.day + '日 ' + parts.weekday);
    }
    if (st.show.location) { segs.push('📍' + loc.city); htmlSegs.push('📍' + loc.city); }
    if (st.show.weather) { segs.push(loc.wx + ' ' + loc.temp); htmlSegs.push(loc.wx + ' ' + loc.temp); }
    return {
      centerName: st.centerName,
      centerText: '🧠' + st.centerName, /* 大脑图标常在 */
      centerHidden: !st.show.center,
      location: st.location, city: loc.city, tz: tz,
      time: time, dateText: parts.month + '月' + parts.day + '日 ' + parts.weekday,
      weatherText: loc.wx + ' ' + loc.temp, weatherExample: true, /* 示例天气，不冒充实时 */
      segments: segs, clockHtml: htmlSegs.join(' · '), clockText: segs.join(' · '),
      clockHidden: segs.length === 0,
      clockTitle: loc.city + ' · ' + tz,
      show: st.show,
      topbarShow: SHOW_KEYS.filter(function (k) { return st.show[k]; }).join(',') || 'none',
      locNote: '当前：' + loc.city + ' · ' + tz +
        '，顶栏时间日期按此时区、天气按此城市（原型天气为示例，正式版服务端偏好+天气源接入）。'
    };
  }

  /* 顶栏样式：三栏 1fr/auto/1fr，标题独占中栏真居中，时钟右栏不挤偏；
     只排顶栏自身，不藏任何背景/大脑/聊天元素。 */
  function cssText() {
    return [
      '#topBar{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;padding:0 6px}',
      '#topBar .brand{grid-column:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '#centerName{grid-column:2;justify-self:center;text-align:center;white-space:nowrap;' +
        'text-shadow:0 0 14px rgba(56,189,248,.9)}',
      '#topBar .topRight{grid-column:3;min-width:0;display:flex;justify-content:flex-end;align-items:center;gap:8px}',
      '#clockInfo{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums;' +
        'color:#bae6fd;text-shadow:0 0 10px rgba(56,189,248,.55)}',
      '#clockInfo b{color:#fff;font-weight:700}',
      '#clockInfo[hidden],#centerName[hidden]{display:none}',
      '.topBarSet{display:grid;grid-template-columns:1fr 1fr;gap:6px}',
      '.centerNameInput{width:100%;box-sizing:border-box;padding:6px 10px;border-radius:13px;' +
        'border:1px solid var(--glass-edge);background:rgba(2,10,32,.55);color:#eaf7ff;outline:none}'
    ].join('\n');
  }

  function loadPreference(storage) {
    var raw = {};
    try {
      if (storage) {
        raw.centerName = storage.getItem(KEYS.centerName);
        raw.location = storage.getItem(KEYS.location);
        raw.show = {};
        SHOW_KEYS.forEach(function (k) { raw.show[k] = storage.getItem(showKey(k)) !== 'off'; });
      }
    } catch (e) { /* 坏存储回默认 */ }
    return normalizeState(raw);
  }
  function savePreference(storage, state) {
    var st = normalizeState(state);
    try {
      if (storage) {
        storage.setItem(KEYS.centerName,
          st.centerName === DEFAULT_CENTER ? '' : st.centerName);
        storage.setItem(KEYS.location, st.location);
        SHOW_KEYS.forEach(function (k) { storage.setItem(showKey(k), st.show[k] ? 'on' : 'off'); });
      }
    } catch (e) { /* 坏存储不挡界面 */ }
    return st;
  }

  /* 应用到 DOM：只改顶栏文字/显隐/开关态与 html 数据标记。 */
  function applyTopbar(doc, state, now, localTz) {
    var info = compute(state, now, localTz);
    if (doc) {
      var c = doc.getElementById && doc.getElementById('centerName');
      if (c) { c.textContent = info.centerText; c.hidden = info.centerHidden; }
      var clock = doc.getElementById && doc.getElementById('clockInfo');
      if (clock) { clock.innerHTML = info.clockHtml; clock.hidden = info.clockHidden; clock.title = info.clockTitle; }
      var note = doc.getElementById && doc.getElementById('locNote');
      if (note) note.textContent = info.locNote;
      if (doc.querySelectorAll) {
        doc.querySelectorAll('.topShowBtn[data-top-show]').forEach(function (b) {
          var on = !!info.show[b.dataset.topShow];
          if (b.classList) b.classList.toggle('on', on);
          if (b.setAttribute) b.setAttribute('aria-pressed', String(on));
        });
      }
      if (doc.documentElement && doc.documentElement.dataset) {
        doc.documentElement.dataset.location = info.location;
        doc.documentElement.dataset.topbarShow = info.topbarShow;
      }
      doc.title = info.centerName;
    }
    return info;
  }

  /* 绑定设置件 + 每秒走钟；timer 可注入（测试/宿主节流），unbind 全解。 */
  function bindTopbar(doc, storage, opts) {
    opts = opts || {};
    var state = loadPreference(storage);
    var bound = [];
    function render() { return applyTopbar(doc, state, opts.now && opts.now(), opts.localTz); }
    function commit() { state = savePreference(storage, state); render(); if (opts.onChange) opts.onChange(state); }
    render();
    if (doc && doc.getElementById) {
      var input = doc.getElementById('centerNameInput');
      if (input) {
        input.value = state.centerName;
        input.oninput = function () { state.centerName = normalizeCenter(input.value); commit(); };
        bound.push(input);
      }
      var sel = doc.getElementById('locSelect');
      if (sel) {
        sel.value = state.location;
        sel.onchange = function () { state.location = normalizeLocation(sel.value); commit(); };
        bound.push(sel);
      }
    }
    if (doc && doc.querySelectorAll) {
      doc.querySelectorAll('.topShowBtn[data-top-show]').forEach(function (b) {
        if (SHOW_KEYS.indexOf(b.dataset.topShow) < 0) return;
        b.onclick = function () {
          state.show[b.dataset.topShow] = !state.show[b.dataset.topShow];
          commit();
        };
        bound.push(b);
      });
    }
    var setI = opts.setInterval || (typeof setInterval !== 'undefined' ? setInterval : null);
    var clearI = opts.clearInterval || (typeof clearInterval !== 'undefined' ? clearInterval : null);
    var timer = setI ? setI(render, opts.intervalMs || 1000) : null;
    return {
      getState: function () { return normalizeState(state); },
      render: render,
      unbind: function () {
        bound.forEach(function (x) { x.onclick = null; x.oninput = null; x.onchange = null; });
        if (timer !== null && clearI) clearI(timer);
      }
    };
  }

  var api = { DEFAULT_CENTER: DEFAULT_CENTER, DEFAULT_LOCATION: DEFAULT_LOCATION,
    CENTER_MAX: CENTER_MAX, SHOW_KEYS: SHOW_KEYS, KEYS: KEYS, showKey: showKey, LOCS: LOCS,
    normalizeCenter: normalizeCenter, normalizeLocation: normalizeLocation,
    normalizeShow: normalizeShow, normalizeState: normalizeState,
    compute: compute, cssText: cssText,
    loadPreference: loadPreference, savePreference: savePreference,
    applyTopbar: applyTopbar, bindTopbar: bindTopbar };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.NexusTopbar = api;
})(typeof window !== 'undefined' ? window : globalThis);
