/* 背景图片选择代码件（驾驶舱移动面，2026-12-24）
 * 来源：双端原型背景图片设置抽出（掌舵人 18:32-18:42 定版）：
 *       默认简朴星星元素（舒服、元素量不变）；设置里可选我们准备好的
 *       全息（宇宙飞船驾驶舱全息大屏、无人物）/星云/极光，
 *       或用户上传自己的图片（正式版存用户空间、算会员容量）。
 * 口径：只换背景图层，星星/知识图谱/大脑/聊天/输入等元素常驻，
 *       选图片也不删元素；上传未开通只占位，不冒充已开通、
 *       不换当前背景。偏好 nexus-bg-image 双端同键，
 *       正式版服务端偏好，本件只收 storage 适配器。
 * 仓内落点（主席亲推时）：public/js/bg_image.js，宿主前置
 *       html[data-bg] + #stage + .bgBtn[data-bg-choice] + #bgNote，
 *       cssText() 规则并入主样式，素材路径由宿主 assetsBase 注入。
 * 只管背景选择，不碰星星数量/大脑/栏目/聊天任何元素。 */
(function (global) {
  'use strict';
  var CHOICES = ['default', 'holo', 'nebula', 'aurora'];
  var UPLOAD = 'upload';
  var DEFAULT_CHOICE = 'default';
  var STORAGE_KEY = 'nexus-bg-image';
  var LABELS = { default: '默认这张', holo: '全息', nebula: '星云', aurora: '极光', upload: '我的图片' };
  var ASSETS = { holo: 'holo-cockpit-bg.jpg', nebula: 'nebula-bg-2948.jpg', aurora: 'deepspace-bg-2948.jpg' };

  function isChoice(v) { return CHOICES.indexOf(v) >= 0; }
  function normalize(v) { return isChoice(v) ? v : DEFAULT_CHOICE; }

  /* 纯计算：选择 -> html[data-bg] 值/标签/素材/元素保留标记。 */
  function compute(choice) {
    var c = normalize(choice);
    return {
      choice: c, label: LABELS[c], isDefault: c === DEFAULT_CHOICE,
      dataBg: c, asset: ASSETS[c] || null,
      keepElements: true, /* 星星/图谱/大脑常驻，换图不删元素 */
      note: '当前背景：' + LABELS[c] + '。只换背景图，星星与大脑元素不变；我的图片上传即将开放（正式版存你的空间）。'
    };
  }

  /* 点选判定：upload 占位不换背景、不开通；未知值回默认。 */
  function select(current, picked) {
    var cur = normalize(current);
    if (picked === UPLOAD) {
      return { choice: cur, changed: false, uploadOpen: false,
        note: '我的图片上传即将开放：正式版可上传自己的背景图，存你的空间、只你自己用。当前背景不变（' + LABELS[cur] + '）。' };
    }
    var next = normalize(picked);
    return { choice: next, changed: next !== cur, uploadOpen: false, note: compute(next).note };
  }

  function cssText(assetsBase) {
    var base = assetsBase || 'assets-final/';
    return [
      'html[data-bg="holo"] #stage{background:linear-gradient(180deg,rgba(2,10,32,.34),rgba(2,6,23,.52) 58%,rgba(2,6,23,.72)),radial-gradient(ellipse 62% 54% at 50% 42%,rgba(45,212,191,.20),transparent 68%),url(\'' + base + ASSETS.holo + '\') 50% 50%/cover no-repeat}',
      'html[data-bg="nebula"] #stage{background:radial-gradient(ellipse 58% 50% at 24% 28%,rgba(217,70,239,.44),transparent 68%),radial-gradient(ellipse 54% 48% at 82% 72%,rgba(124,108,240,.50),transparent 70%),radial-gradient(ellipse 42% 36% at 58% 18%,rgba(56,189,248,.28),transparent 66%),linear-gradient(180deg,rgba(24,8,48,.20),rgba(8,4,28,.46)),url(\'' + base + ASSETS.nebula + '\') center/cover no-repeat}',
      'html[data-bg="aurora"] #stage{background:radial-gradient(ellipse 72% 34% at 28% 12%,rgba(52,255,190,.46),transparent 68%),radial-gradient(ellipse 64% 30% at 76% 26%,rgba(45,212,191,.38),transparent 70%),linear-gradient(118deg,transparent 18%,rgba(110,255,205,.24) 36%,rgba(56,189,248,.16) 52%,transparent 70%),linear-gradient(180deg,rgba(2,24,28,.16),rgba(2,10,24,.48)),url(\'' + base + ASSETS.aurora + '\') center/cover no-repeat}',
      '.bgRow{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}',
      '.bgBtn{padding:4px;border-radius:13px;border:1px solid var(--glass-edge);background:var(--glass);color:#eaf7ff;font-size:11.5px;cursor:pointer;min-width:0}',
      '.bgBtn.on{border-color:rgba(94,234,212,.95);box-shadow:0 0 14px rgba(45,212,191,.55),inset 0 0 12px rgba(45,212,191,.35);font-weight:700}',
      '.bgBtn.upload{opacity:.82}'
    ].join('\n');
  }

  function loadPreference(storage) {
    try { return normalize(storage && storage.getItem(STORAGE_KEY)); }
    catch (e) { return DEFAULT_CHOICE; }
  }
  function savePreference(storage, choice) {
    var c = normalize(choice);
    try { if (storage) storage.setItem(STORAGE_KEY, c); } catch (e) { /* 坏存储不挡界面 */ }
    return c;
  }

  /* 应用到 DOM：只改 html[data-bg] 与按钮选中态/说明，不动任何元素层。 */
  function applyBg(doc, choice) {
    var info = compute(choice);
    if (doc && doc.documentElement) doc.documentElement.dataset.bg = info.dataBg;
    if (doc && doc.querySelectorAll) {
      doc.querySelectorAll('.bgBtn[data-bg-choice]').forEach(function (x) {
        var on = x.dataset.bgChoice === info.choice;
        if (x.classList) x.classList.toggle('on', on);
        if (x.getAttribute && x.getAttribute('role') === 'radio') x.setAttribute('aria-checked', String(on));
      });
      var n = doc.getElementById && doc.getElementById('bgNote');
      if (n) n.textContent = info.note;
    }
    return info;
  }

  function bindBg(doc, storage, onChange) {
    var current = loadPreference(storage);
    applyBg(doc, current);
    var bound = [];
    if (doc && doc.querySelectorAll) {
      doc.querySelectorAll('.bgBtn[data-bg-choice]').forEach(function (x) {
        var handler = function () {
          var r = select(current, x.dataset.bgChoice);
          current = r.choice;
          if (r.changed) { savePreference(storage, current); applyBg(doc, current); }
          else { var n = doc.getElementById && doc.getElementById('bgNote'); if (n) n.textContent = r.note; }
          if (onChange) onChange(r);
        };
        x.onclick = handler; bound.push(x);
      });
    }
    return { getChoice: function () { return current; },
             unbind: function () { bound.forEach(function (x) { x.onclick = null; }); } };
  }

  var api = { CHOICES: CHOICES, UPLOAD: UPLOAD, DEFAULT_CHOICE: DEFAULT_CHOICE,
    STORAGE_KEY: STORAGE_KEY, LABELS: LABELS, ASSETS: ASSETS,
    isChoice: isChoice, normalize: normalize, compute: compute, select: select,
    cssText: cssText, loadPreference: loadPreference, savePreference: savePreference,
    applyBg: applyBg, bindBg: bindBg };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.NexusBgImage = api;
})(typeof window !== 'undefined' ? window : globalThis);
