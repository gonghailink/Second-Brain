/* 大脑旋转代码件（驾驶舱移动面，2026-12-24）
 * 来源：双端原型 cockpit-final-prototype.html / cockpit-desktop-prototype.html
 *       大脑旋转设置逻辑逐字抽出（数值钉死，测试对原型防漂移）。
 * 口径（掌舵人 18:08-18:13）：默认打开自动旋转、默认左旋转、慢中快三档默认慢；
 *       左右立体慢摆 rotateY(-24deg <-> +24deg) 绕竖轴，像地球仪，不是风车平面 rotate。
 *       设置里可关、可选左/右旋转、可选慢(24s)/中(12s)/快(6s)。
 * 方向修正：原型用 animation-direction:reverse 作用在对称 keyframes 上，
 *       左右两向逐时刻角度相同（等于没分方向）；本件改双 keyframes
 *       brainSway（先左偏）/brainSwayRight（先右偏），左右真相反，
 *       双端原型待同步此修正，测试明标不冒充已同步。
 * 仓内落点（主席亲推时）：public/js/brain_spin.js，宿主在主脚本前引入，
 *       并把 cssText() 的规则并入主样式（或等价 <style>），按钮用 data-spin /
 *       data-spin-speed / data-spin-dir 三组属性，宿主前置 #brainWrap / #brainImg。
 * 退回路：摘掉引入并恢复内嵌 applySpin，版面不动。
 * 偏好：原型 localStorage nexus-brain-spin / nexus-brain-spin-speed /
 *       nexus-brain-spin-dir 双端同键；正式版服务端偏好记忆，
 *       本件只收 storage 适配器（getItem/setItem），不绑死 localStorage。
 * 公共面无内部方法名；只管旋转动画，不碰版面尺寸/位置，星星闪、知识图谱稳不变。 */
(function (global) {
  'use strict';

  var DEFAULT_ON = 'on';
  var DEFAULT_SPEED = 'slow';
  var DEFAULT_DIR = 'left';
  var SWAY_DEG = 24;
  var PERSPECTIVE_PX = 900;
  var STORAGE_ON_KEY = 'nexus-brain-spin';
  var STORAGE_SPEED_KEY = 'nexus-brain-spin-speed';
  var STORAGE_DIR_KEY = 'nexus-brain-spin-dir';

  /* 顺序即设置里展示顺序；秒数/方向与原型 CSS 逐字一致。 */
  var SPEEDS = [
    { id: 'slow', name: '慢', note: '默认', seconds: 24 },
    { id: 'mid', name: '中', note: '', seconds: 12 },
    { id: 'fast', name: '快', note: '', seconds: 6 }
  ];
  var DIRS = [
    { id: 'left', name: '左旋转', note: '默认', animationDirection: 'normal' },
    { id: 'right', name: '右旋转', note: '', animationDirection: 'normal' }
  ];
  var ON_STATES = ['on', 'off'];

  var SPEED_BY_ID = {}, DIR_BY_ID = {};
  SPEEDS.forEach(function (s) { SPEED_BY_ID[s.id] = s; });
  DIRS.forEach(function (d) { DIR_BY_ID[d.id] = d; });

  function normalizeOn(v) {
    return ON_STATES.indexOf(v) >= 0 ? v : DEFAULT_ON;
  }
  function normalizeSpeed(v) {
    return Object.prototype.hasOwnProperty.call(SPEED_BY_ID, v) ? v : DEFAULT_SPEED;
  }
  function normalizeDir(v) {
    return Object.prototype.hasOwnProperty.call(DIR_BY_ID, v) ? v : DEFAULT_DIR;
  }
  function normalize(pref) {
    pref = pref || {};
    return {
      on: normalizeOn(pref.on),
      speed: normalizeSpeed(pref.speed),
      dir: normalizeDir(pref.dir)
    };
  }

  /* 纯计算：一套偏好 -> 动画实况（关时 animation:none，其余照原型）。 */
  function computeSpin(pref) {
    var p = normalize(pref);
    var speed = SPEED_BY_ID[p.speed];
    var dir = DIR_BY_ID[p.dir];
    return {
      on: p.on, speed: p.speed, dir: p.dir,
      animationName: p.on === 'off' ? 'none' : (p.dir === 'right' ? 'brainSwayRight' : 'brainSway'),
      durationSeconds: speed.seconds,
      durationCss: speed.seconds + 's',
      animationDirection: dir.animationDirection,
      timingFunction: 'ease-in-out',
      iterationCount: 'infinite',
      swayDeg: SWAY_DEG,
      perspectivePx: PERSPECTIVE_PX
    };
  }

  /* 某时刻的 rotateY 角度（度），与 CSS brainSway 同相位：
   * 0s=-24、半周期=+24、整周期=-24，ease-in-out 近似用余弦缓动；
   * 右旋转先向右偏 +24、半周期 -24，与左旋转逐时刻反号。
   * 关时恒 0（无动画，大脑正立）。 */
  function angleAt(pref, elapsedSeconds) {
    var p = normalize(pref);
    if (p.on === 'off') return 0;
    var t = Number(elapsedSeconds);
    if (!isFinite(t) || t < 0) t = 0;
    var period = SPEED_BY_ID[p.speed].seconds;
    var phase = (t % period) / period;
    var eased = (1 - Math.cos(2 * Math.PI * phase)) / 2; /* 0->1->0 */
    var angle = -SWAY_DEG + 2 * SWAY_DEG * eased;
    return p.dir === 'right' ? -angle : angle;
  }

  /* CSS 规则（速度/摆幅/开关照原型，方向双 keyframes 修正见文件头；
   * 宿主并入主样式；#brainWrap 透视在宿主布局里，
   * 本件只给旋转相关规则，reduced-motion 关动画照原型）。 */
  function cssText() {
    return [
      '#brainImg{animation:brainSway 24s ease-in-out infinite;transform-style:preserve-3d;will-change:transform}',
      '@keyframes brainSway{0%,100%{transform:rotateY(-24deg)}50%{transform:rotateY(24deg)}}',
      '@keyframes brainSwayRight{0%,100%{transform:rotateY(24deg)}50%{transform:rotateY(-24deg)}}',
      '@media(prefers-reduced-motion:reduce){#brainImg{animation:none}}',
      'html[data-spin="off"] #brainImg{animation:none}',
      'html[data-spin-speed="slow"] #brainImg{animation-duration:24s}',
      'html[data-spin-speed="mid"] #brainImg{animation-duration:12s}',
      'html[data-spin-speed="fast"] #brainImg{animation-duration:6s}',
      'html[data-spin-dir="left"] #brainImg{animation-name:brainSway}',
      'html[data-spin-dir="right"] #brainImg{animation-name:brainSwayRight}'
    ].join('\n');
  }

  function loadPreference(storage) {
    var pref = { on: DEFAULT_ON, speed: DEFAULT_SPEED, dir: DEFAULT_DIR };
    if (storage) {
      try {
        pref = normalize({
          on: storage.getItem(STORAGE_ON_KEY),
          speed: storage.getItem(STORAGE_SPEED_KEY),
          dir: storage.getItem(STORAGE_DIR_KEY)
        });
      } catch (e) { /* 存储不可用回默认，不崩界面 */ }
    }
    return pref;
  }

  function savePreference(storage, pref) {
    if (!storage) return false;
    var p = normalize(pref);
    try {
      storage.setItem(STORAGE_ON_KEY, p.on);
      storage.setItem(STORAGE_SPEED_KEY, p.speed);
      storage.setItem(STORAGE_DIR_KEY, p.dir);
      return true;
    } catch (e) { return false; }
  }

  function markButtons(doc, selector, attr, value) {
    if (!doc.querySelectorAll) return;
    doc.querySelectorAll(selector).forEach(function (x) {
      var on = x.dataset[attr] === value;
      x.classList.toggle('on', on);
      x.setAttribute('aria-pressed', on);
    });
  }

  /* 落到 DOM：html dataset.spin/spinSpeed/spinDir（即 data-spin /
   * data-spin-speed / data-spin-dir，CSS 据此切动画）+ 三组按钮选中态。
   * doc 可注入（测试用假 doc）；不传则用全局 document。 */
  function applySpin(pref, doc, storage) {
    var p = normalize(pref);
    var d = doc || (typeof document !== 'undefined' ? document : null);
    if (d && d.documentElement) {
      d.documentElement.dataset.spin = p.on;
      d.documentElement.dataset.spinSpeed = p.speed;
      d.documentElement.dataset.spinDir = p.dir;
      markButtons(d, '[data-spin]', 'spin', p.on);
      markButtons(d, '[data-spin-speed]', 'spinSpeed', p.speed);
      markButtons(d, '[data-spin-dir]', 'spinDir', p.dir);
    }
    savePreference(storage, p);
    return p;
  }

  /* 绑设置按钮点击：点哪组改哪项，其余保持，落 DOM+存偏好后回调 onChange(pref)。
   * 返回解绑函数（无 DOM 时返回空函数）。 */
  function bindSpin(initial, doc, storage, onChange) {
    var d = doc || (typeof document !== 'undefined' ? document : null);
    var pref = applySpin(initial, d, storage);
    if (!d || !d.querySelectorAll) return function () {};
    var bound = [];
    [['[data-spin]', 'spin', 'on'],
     ['[data-spin-speed]', 'spinSpeed', 'speed'],
     ['[data-spin-dir]', 'spinDir', 'dir']].forEach(function (row) {
      d.querySelectorAll(row[0]).forEach(function (x) {
        var handler = function () {
          pref[row[2]] = x.dataset[row[1]];
          pref = applySpin(pref, d, storage);
          if (onChange) onChange(pref);
        };
        x.onclick = handler;
        bound.push(x);
      });
    });
    return function () { bound.forEach(function (x) { x.onclick = null; }); };
  }

  var api = {
    SPEEDS: SPEEDS, DIRS: DIRS, ON_STATES: ON_STATES,
    DEFAULT_ON: DEFAULT_ON, DEFAULT_SPEED: DEFAULT_SPEED, DEFAULT_DIR: DEFAULT_DIR,
    SWAY_DEG: SWAY_DEG, PERSPECTIVE_PX: PERSPECTIVE_PX,
    STORAGE_ON_KEY: STORAGE_ON_KEY,
    STORAGE_SPEED_KEY: STORAGE_SPEED_KEY,
    STORAGE_DIR_KEY: STORAGE_DIR_KEY,
    normalizeOn: normalizeOn, normalizeSpeed: normalizeSpeed,
    normalizeDir: normalizeDir, normalize: normalize,
    computeSpin: computeSpin, angleAt: angleAt, cssText: cssText,
    loadPreference: loadPreference, savePreference: savePreference,
    applySpin: applySpin, bindSpin: bindSpin
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.NexusBrainSpin = api;
})(typeof window !== 'undefined' ? window : globalThis);
