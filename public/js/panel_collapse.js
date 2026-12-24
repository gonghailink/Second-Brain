/* 左右栏目伸缩代码件（驾驶舱移动面，2026-12-24）
 * 来源：桌面原型 cockpit-desktop-prototype.html 左右栏目伸缩逻辑抽出
 *       （掌舵人 18:18：左右分别伸缩、只留圆钮、默认打开不伸缩；
 *        18:22：只伸缩不删元素，星星等背景元素常驻不藏）。
 * 口径：默认双开；每侧一个 44px 圆形按钮，点哪侧收哪侧，收起后只留
 *       该圆钮贴边（left/right:10px）再点恢复；两侧独立互不影响；
 *       中央随之变宽。偏好 nexus-panel-left/right（open/collapsed），
 *       正式版服务端偏好，本件只收 storage 适配器。
 * 仓内落点（主席亲推时）：public/js/panel_collapse.js，宿主前置
 *       #stage/#leftPanel/#rightPanel/#leftToggle/#rightToggle，
 *       cssText() 规则并入主样式。退回路：摘引入恢复内嵌 applyPanel。
 * 只管栏目伸缩，不碰背景/星星/大脑/聊天/输入任何元素。 */
(function (global) {
  'use strict';
  var SIDES = ['left', 'right'];
  var STATES = ['open', 'collapsed'];
  var DEFAULT_STATE = 'open';
  var TOGGLE_PX = 44, EDGE_PX = 10, DURATION_S = 0.45;
  var STORAGE_KEYS = { left: 'nexus-panel-left', right: 'nexus-panel-right' };
  var LABELS = { left: '左栏', right: '右栏' };

  function isSide(s) { return SIDES.indexOf(s) >= 0; }
  function normalizeState(v) { return STATES.indexOf(v) >= 0 ? v : DEFAULT_STATE; }
  function normalize(pref) {
    pref = pref || {};
    return { left: normalizeState(pref.left), right: normalizeState(pref.right) };
  }
  function toggleState(state) { return normalizeState(state) === 'open' ? 'collapsed' : 'open'; }

  /* 纯计算：一侧状态 -> 类名/圆钮字形/无障碍/贴边位置。 */
  function computeSide(side, state) {
    if (!isSide(side)) throw new RangeError('unknown side: ' + side);
    var st = normalizeState(state), open = st === 'open';
    return {
      side: side, state: st, open: open,
      stageClass: side + '-collapsed',
      panelId: side + 'Panel', toggleId: side + 'Toggle',
      glyph: side === 'left' ? (open ? '‹' : '›') : (open ? '›' : '‹'),
      ariaExpanded: String(open), ariaHidden: String(!open), inert: !open,
      label: (open ? '收起' : '展开') + LABELS[side],
      edgePx: open ? null : EDGE_PX, togglePx: TOGGLE_PX, durationS: DURATION_S
    };
  }
  function compute(pref) {
    var p = normalize(pref);
    return { left: computeSide('left', p.left), right: computeSide('right', p.right),
             bothOpen: p.left === 'open' && p.right === 'open',
             bothCollapsed: p.left === 'collapsed' && p.right === 'collapsed' };
  }

  function cssText() {
    return [
      '#leftPanel{width:var(--leftPanelW);transition:transform .45s cubic-bezier(.22,.9,.28,1),opacity .3s ease,visibility 0s}',
      '#rightPanel{width:var(--rightPanelW);justify-self:end;transition:transform .45s cubic-bezier(.22,.9,.28,1),opacity .3s ease,visibility 0s}',
      '#stage.left-collapsed{--leftCol:0px}',
      '#stage.right-collapsed{--rightCol:0px}',
      '#stage.left-collapsed #leftPanel{transform:translateX(calc(-100% - 32px));opacity:0;visibility:hidden;pointer-events:none;transition:transform .45s cubic-bezier(.22,.9,.28,1),opacity .3s ease,visibility 0s .45s}',
      '#stage.right-collapsed #rightPanel{transform:translateX(calc(100% + 32px));opacity:0;visibility:hidden;pointer-events:none;transition:transform .45s cubic-bezier(.22,.9,.28,1),opacity .3s ease,visibility 0s .45s}',
      '#stage>.panelToggle{position:absolute;top:50%;z-index:12;width:44px;height:44px;border-radius:50%;transform:translateY(-50%);display:flex;align-items:center;justify-content:center;font-size:24px;line-height:1;color:#f0f9ff;cursor:pointer;border:1.5px solid rgba(186,230,253,.75);background:radial-gradient(circle at 32% 28%,rgba(255,255,255,.34),rgba(56,189,248,.24) 52%,rgba(3,105,161,.30));backdrop-filter:var(--glass-blur);-webkit-backdrop-filter:var(--glass-blur);box-shadow:var(--glass-shadow),0 0 18px rgba(56,189,248,.50);transition:left .45s cubic-bezier(.22,.9,.28,1),right .45s cubic-bezier(.22,.9,.28,1),box-shadow .2s ease}',
      '.panelToggle:hover{box-shadow:var(--glass-shadow),0 0 28px rgba(45,212,191,.75)}',
      '.panelToggle:focus-visible{outline:2px solid rgba(94,234,212,.95);outline-offset:3px}',
      '#leftToggle{left:calc(16px + var(--leftPanelW) - 22px)}',
      '#rightToggle{right:calc(16px + var(--rightPanelW) - 22px)}',
      '#stage.left-collapsed #leftToggle{left:10px}',
      '#stage.right-collapsed #rightToggle{right:10px}',
      '@media(prefers-reduced-motion:reduce){#stage,#leftPanel,#rightPanel,.panelToggle{transition:none}}'
    ].join('\n');
  }

  function loadPreference(storage) {
    var out = { left: DEFAULT_STATE, right: DEFAULT_STATE };
    if (!storage || typeof storage.getItem !== 'function') return out;
    SIDES.forEach(function (s) {
      try { out[s] = normalizeState(storage.getItem(STORAGE_KEYS[s])); }
      catch (e) { out[s] = DEFAULT_STATE; }
    });
    return out;
  }
  function savePreference(storage, pref) {
    var p = normalize(pref);
    if (storage && typeof storage.setItem === 'function') {
      SIDES.forEach(function (s) {
        try { storage.setItem(STORAGE_KEYS[s], p[s]); } catch (e) {}
      });
    }
    return p;
  }

  /* DOM 应用：stage 类 + 圆钮 + 面板 aria/inert；不触碰任何背景元素。 */
  function applyPanels(doc, pref) {
    var p = normalize(pref), stage = doc.getElementById('stage');
    SIDES.forEach(function (side) {
      var c = computeSide(side, p[side]);
      var panel = doc.getElementById(c.panelId), btn = doc.getElementById(c.toggleId);
      if (stage && stage.classList) stage.classList.toggle(c.stageClass, !c.open);
      if (btn) {
        btn.setAttribute('aria-expanded', c.ariaExpanded);
        btn.setAttribute('aria-label', c.label);
        btn.title = c.label; btn.textContent = c.glyph;
      }
      if (panel) {
        panel.setAttribute('aria-hidden', c.ariaHidden);
        if ('inert' in panel) panel.inert = c.inert;
      }
    });
    return p;
  }

  /* 绑定圆钮：点一侧只翻该侧、存偏好、回调；返回解绑函数。 */
  function bindPanels(doc, storage, onChange) {
    var pref = loadPreference(storage);
    applyPanels(doc, pref);
    var handlers = {};
    SIDES.forEach(function (side) {
      var btn = doc.getElementById(side + 'Toggle');
      if (!btn || typeof btn.addEventListener !== 'function') return;
      handlers[side] = function () {
        pref[side] = toggleState(pref[side]);
        applyPanels(doc, pref); savePreference(storage, pref);
        if (typeof onChange === 'function') onChange(normalize(pref), side);
      };
      btn.addEventListener('click', handlers[side]);
    });
    return {
      getPreference: function () { return normalize(pref); },
      unbind: function () {
        SIDES.forEach(function (side) {
          var btn = doc.getElementById(side + 'Toggle');
          if (btn && handlers[side] && typeof btn.removeEventListener === 'function')
            btn.removeEventListener('click', handlers[side]);
        });
      }
    };
  }

  var api = {
    SIDES: SIDES.slice(), STATES: STATES.slice(), DEFAULT_STATE: DEFAULT_STATE,
    TOGGLE_PX: TOGGLE_PX, EDGE_PX: EDGE_PX, DURATION_S: DURATION_S,
    STORAGE_KEYS: { left: STORAGE_KEYS.left, right: STORAGE_KEYS.right },
    normalizeState: normalizeState, normalize: normalize, toggleState: toggleState,
    computeSide: computeSide, compute: compute, cssText: cssText,
    loadPreference: loadPreference, savePreference: savePreference,
    applyPanels: applyPanels, bindPanels: bindPanels
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (global) global.NexusPanelCollapse = api;
})(typeof window !== 'undefined' ? window : null);
