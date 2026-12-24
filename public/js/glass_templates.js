/* 玻璃显示模板代码件（驾驶舱移动面，2026-12-24）
 * 来源：双端原型 cockpit-final-prototype.html / cockpit-desktop-prototype.html
 *       六模板 CSS 变量 + BASE alpha + applyDisplay 逻辑逐字抽出（数值钉死，测试对原型防漂移）。
 * 六模板：全透明 Crystal(默认)/清透 Clear/磨砂 Glass/星云 Nebula/极光 Aurora/实底 Solid，
 * 浓度滑杆 40–160% 按模板基准 alpha 等比缩放（实底不缩放、滑杆禁用）。
 * 仓内落点（主席亲推时）：public/js/glass_templates.js，宿主在主脚本前引入；
 * 退回路：摘掉引入并恢复内嵌 applyDisplay，版面不动。
 * 偏好：原型 localStorage nexus-display / nexus-density；正式版服务端偏好记忆，
 *       本件只收 storage 适配器（getItem/setItem），不绑死 localStorage。
 * 公共面无内部方法名；只管玻璃变量，不碰版面尺寸/位置。 */
(function (global) {
  'use strict';

  var DEFAULT_TEMPLATE = 'crystal';
  var DENSITY_MIN = 40;
  var DENSITY_MAX = 160;
  var DENSITY_DEFAULT = 100;
  var STORAGE_TEMPLATE_KEY = 'nexus-display';
  var STORAGE_DENSITY_KEY = 'nexus-density';

  /* 顺序即设置里展示顺序；alpha 基准与原型 BASE 逐字一致，
   * tint/edge/blur/sat 与原型 :root 及 html[data-display] 逐字一致。 */
  var TEMPLATES = [
    { id: 'crystal', name: '全透明', en: 'Crystal', note: '默认',
      tint1: '255 255 255', tint2: '125 211 252', edgeRgb: '186 230 253',
      edgeA: 0.30, blur: '3px', sat: '130%',
      alpha: { g1: .03, g2: .015, g3: .005, me1: .22, me2: .18, on1: .30, on2: .25, btn1: .22, btn2: .14, panel: .06 } },
    { id: 'clear', name: '清透', en: 'Clear', note: '大脑最亮',
      tint1: '255 255 255', tint2: '125 211 252', edgeRgb: '186 230 253',
      edgeA: 0.38, blur: '8px', sat: '140%',
      alpha: { g1: .08, g2: .035, g3: .015, me1: .34, me2: .28, on1: .38, on2: .32, btn1: .30, btn2: .20, panel: .14 } },
    { id: 'glass', name: '磨砂玻璃', en: 'Glass', note: '磨砂',
      tint1: '255 255 255', tint2: '125 211 252', edgeRgb: '186 230 253',
      edgeA: 0.5, blur: '14px', sat: '160%',
      alpha: { g1: .16, g2: .07, g3: .03, me1: .5, me2: .42, on1: .6, on2: .5, btn1: .45, btn2: .28, panel: .28 } },
    { id: 'nebula', name: '星云', en: 'Nebula', note: '紫',
      tint1: '196 181 253', tint2: '124 108 240', edgeRgb: '216 200 255',
      edgeA: 0.5, blur: '12px', sat: '170%',
      alpha: { g1: .14, g2: .10, g3: .04, me1: .48, me2: .40, on1: .58, on2: .48, btn1: .42, btn2: .30, panel: .24 } },
    { id: 'aurora', name: '极光', en: 'Aurora', note: '青绿',
      tint1: '167 243 208', tint2: '45 212 191', edgeRgb: '153 246 228',
      edgeA: 0.48, blur: '12px', sat: '165%',
      alpha: { g1: .12, g2: .08, g3: .03, me1: .44, me2: .36, on1: .54, on2: .44, btn1: .40, btn2: .27, panel: .22 } },
    { id: 'solid', name: '实底', en: 'Solid', note: '看字清',
      tint1: '8 22 48', tint2: '10 34 66', edgeRgb: '186 230 253',
      edgeA: 0.55, blur: '0px', sat: '100%',
      alpha: { g1: .94, g2: .92, g3: .90, me1: .92, me2: .88, on1: .95, on2: .9, btn1: .92, btn2: .85, panel: .96 } }
  ];

  var BY_ID = {};
  TEMPLATES.forEach(function (t) { BY_ID[t.id] = t; });

  /* alpha 键 -> CSS 变量名（panel 例外，对原型 --panel-a） */
  var ALPHA_VARS = [
    ['g1', '--g1'], ['g2', '--g2'], ['g3', '--g3'],
    ['me1', '--me1'], ['me2', '--me2'], ['on1', '--on1'], ['on2', '--on2'],
    ['btn1', '--btn1'], ['btn2', '--btn2'], ['panel', '--panel-a']
  ];

  function normalizeTemplate(id) {
    return Object.prototype.hasOwnProperty.call(BY_ID, id) ? id : DEFAULT_TEMPLATE;
  }

  function clampDensity(pct) {
    var n = Number(pct);
    if (!isFinite(n)) return DENSITY_DEFAULT;
    return Math.min(DENSITY_MAX, Math.max(DENSITY_MIN, Math.round(n)));
  }

  /* 纯计算：一套模板+浓度 -> 要写到 :root 的全部 CSS 变量（字符串值）。
   * 浓度只缩放 alpha 并封顶 1；实底不缩放（原型口径）。 */
  function computeVars(templateId, densityPct) {
    var t = BY_ID[normalizeTemplate(templateId)];
    var dens = clampDensity(densityPct);
    var f = t.id === 'solid' ? 1 : dens / 100;
    var vars = {
      '--t1': t.tint1, '--t2': t.tint2, '--edge-rgb': t.edgeRgb,
      '--edge-a': String(t.edgeA), '--blur': t.blur, '--sat': t.sat
    };
    ALPHA_VARS.forEach(function (pair) {
      vars[pair[1]] = Math.min(1, t.alpha[pair[0]] * f).toFixed(3);
    });
    return vars;
  }

  function loadPreference(storage) {
    var id = DEFAULT_TEMPLATE, dens = DENSITY_DEFAULT;
    if (storage) {
      try {
        id = normalizeTemplate(storage.getItem(STORAGE_TEMPLATE_KEY));
        var raw = storage.getItem(STORAGE_DENSITY_KEY);
        dens = raw === null || raw === undefined ? DENSITY_DEFAULT : clampDensity(raw);
      } catch (e) { /* 存储不可用回默认，不崩界面 */ }
    }
    return { template: id, density: dens };
  }

  function savePreference(storage, pref) {
    if (!storage) return false;
    try {
      storage.setItem(STORAGE_TEMPLATE_KEY, normalizeTemplate(pref.template));
      storage.setItem(STORAGE_DENSITY_KEY, String(clampDensity(pref.density)));
      return true;
    } catch (e) { return false; }
  }

  /* 落到 DOM：dataset.display + CSS 变量 + 按钮选中态 + 滑杆（实底禁用）。
   * doc 可注入（测试用假 doc）；不传则用全局 document。 */
  function applyGlass(pref, doc, storage) {
    var id = normalizeTemplate(pref && pref.template);
    var dens = clampDensity(pref && pref.density);
    var d = doc || (typeof document !== 'undefined' ? document : null);
    if (d && d.documentElement) {
      d.documentElement.dataset.display = id;
      var vars = computeVars(id, dens);
      var style = d.documentElement.style;
      Object.keys(vars).forEach(function (k) { style.setProperty(k, vars[k]); });
      if (d.querySelectorAll) {
        d.querySelectorAll('.dispBtn').forEach(function (x) {
          var on = x.dataset.display === id;
          x.classList.toggle('on', on);
          x.setAttribute('aria-checked', on);
        });
      }
      var slider = d.getElementById && d.getElementById('density');
      var label = d.getElementById && d.getElementById('densityVal');
      if (slider) { slider.value = dens; slider.disabled = id === 'solid'; }
      if (label) label.textContent = dens + '%';
    }
    savePreference(storage, { template: id, density: dens });
    return { template: id, density: dens };
  }

  var api = {
    TEMPLATES: TEMPLATES,
    DEFAULT_TEMPLATE: DEFAULT_TEMPLATE,
    DENSITY_MIN: DENSITY_MIN, DENSITY_MAX: DENSITY_MAX, DENSITY_DEFAULT: DENSITY_DEFAULT,
    STORAGE_TEMPLATE_KEY: STORAGE_TEMPLATE_KEY, STORAGE_DENSITY_KEY: STORAGE_DENSITY_KEY,
    normalizeTemplate: normalizeTemplate,
    clampDensity: clampDensity,
    computeVars: computeVars,
    loadPreference: loadPreference,
    savePreference: savePreference,
    applyGlass: applyGlass
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.NexusGlass = api;
})(typeof window !== 'undefined' ? window : globalThis);
