// Cockpit five centers UI — 接核移植件 (S1 2026-12-28)
// 判定同源 src/lib/cockpit-five-centers-core.ts: ids/labels 顺序钉死,
// badge 0..999, locked 严格 boolean, columns 1..5,
// facade_ready/accepted/purchasable 恒 false, price 恒 null.
// UI 只渲染核判定, 不写死档位; locked 由会员结论 claim 驱动
// (window.FIVE_CENTERS_CLAIM), 无 claim 用默认声明 (badge 0 未锁定,
// 不冒充真数). 非法 claim fail-closed: 五中心全 locked + 具名 defects.
// sellable 回显恒 0. 未部署, facade_ready=false 不变.
// i18n: 标签走 i18n.js cockpit.center* 12语词条 (t 缺失/未命中回退中文核标签);
// 语言切换 setLocale 整页 reload 后 boot 重渲染, 不另设监听.
(function () {
  'use strict';
  var IDS = ['membership', 'data', 'task', 'creation', 'skill'];
  var LABELS = {
    membership: '会员中心', data: '数据中心', task: '任务中心',
    creation: '创作中心', skill: '技能中心'
  };
  var I18N_KEYS = {
    membership: 'cockpit.centerMembership', data: 'cockpit.centerData',
    task: 'cockpit.centerTask', creation: 'cockpit.centerCreation',
    skill: 'cockpit.centerSkill'
  };
  function labelFor(id) {
    if (typeof t === 'function') {
      var v = t(I18N_KEYS[id]);
      if (typeof v === 'string' && v && v !== I18N_KEYS[id]) return v;
    }
    return LABELS[id];
  }
  function lockedTitle() {
    if (typeof t === 'function') {
      var v = t('cockpit.centerLocked');
      if (typeof v === 'string' && v && v !== 'cockpit.centerLocked') return v;
    }
    return 'locked-by-membership';
  }
  var HREFS = {
    membership: '#cockpit-membership-member-center-head',
    data: '#cockpit-membership-data-center-head',
    task: '#cockpit-membership-task-center-head',
    creation: '#cockpit-membership-creation-center-head',
    skill: '#cockpit-membership-skill-center-head'
  };
  // 唯一判定点: 与 TS 核 validateFiveCentersClaim 同口径 (UI 面子集:
  // 精确五项顺序/标签/badge/locked/columns/硬闸恒值).
  function validateFiveCentersClaimUI(input) {
    var defects = [];
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      return { ok: false, facade_ready: false, defects: ['not-object'] };
    }
    if (typeof input.enabled !== 'boolean') defects.push('enabled-not-boolean');
    if (IDS.indexOf(input.active_center) < 0) defects.push('active-center-not-allowed');
    if (!Number.isInteger(input.columns) || input.columns < 1 || input.columns > 5) {
      defects.push('columns-out-of-range');
    }
    if (!Array.isArray(input.centers) || input.centers.length !== 5) {
      defects.push('centers-not-five');
    } else {
      input.centers.forEach(function (e, i) {
        if (!e || typeof e !== 'object') { defects.push('entry-not-object:' + i); return; }
        if (e.id !== IDS[i]) defects.push('entry-id-mismatch:' + i);
        if (e.label_zh !== LABELS[IDS[i]]) defects.push('entry-label-mismatch:' + i);
        if (!Number.isInteger(e.badge_count) || e.badge_count < 0 || e.badge_count > 999) {
          defects.push('badge-count-out-of-range:' + i);
        }
        if (typeof e.locked !== 'boolean') defects.push('locked-not-boolean:' + i);
      });
    }
    if (input.facade_ready !== false) defects.push('facade-claimed-ready');
    if (input.accepted !== false) defects.push('accepted-claimed');
    if (input.purchasable !== false) defects.push('purchasable-claimed');
    if (input.price !== null) defects.push('price-claimed');
    return { ok: defects.length === 0, facade_ready: false, defects: defects };
  }
  function defaultClaim() {
    return {
      enabled: true, active_center: 'membership', columns: 5,
      centers: IDS.map(function (id) {
        return { id: id, label_zh: LABELS[id], badge_count: 0, locked: false };
      }),
      facade_ready: false, accepted: false, purchasable: false, price: null
    };
  }
  function renderFiveCenters(claim) {
    var host = document.getElementById('cockpit-five-centers-nav');
    if (!host) return { ok: false, reason: 'host-missing', facade_ready: false, sellable: 0 };
    var verdict = validateFiveCentersClaimUI(claim);
    var lockedAll = !verdict.ok || claim.enabled !== true;
    host.innerHTML = '';
    host.setAttribute('data-facade-ready', 'false');
    host.setAttribute('data-sellable', '0');
    IDS.forEach(function (id, i) {
      var entry = verdict.ok ? claim.centers[i] : null;
      var locked = lockedAll || entry.locked === true;
      var a = document.createElement('a');
      a.textContent = labelFor(id);
      a.setAttribute('data-center', id);
      a.setAttribute('data-locked', locked ? 'true' : 'false');
      if (locked) {
        a.setAttribute('aria-disabled', 'true');
        a.title = verdict.ok ? lockedTitle() : 'invalid-claim:' + verdict.defects[0];
        a.style.opacity = '0.45';
        a.style.pointerEvents = 'none';
      } else {
        a.href = HREFS[id];
        if (claim.active_center === id) a.setAttribute('aria-current', 'true');
      }
      if (entry && entry.badge_count > 0) {
        var b = document.createElement('span');
        b.textContent = String(entry.badge_count);
        b.setAttribute('data-badge', id);
        a.appendChild(b);
      }
      host.appendChild(a);
    });
    return {
      ok: verdict.ok, defects: verdict.defects, facade_ready: false,
      sellable: 0, price: null, purchasable: false
    };
  }
  var api = {
    validateFiveCentersClaimUI: validateFiveCentersClaimUI,
    defaultClaim: defaultClaim,
    renderFiveCenters: renderFiveCenters,
    IDS: IDS, LABELS: LABELS, I18N_KEYS: I18N_KEYS, labelFor: labelFor
  };
  if (typeof window !== 'undefined') {
    window.CockpitFiveCenters = api;
    var boot = function () {
      renderFiveCenters(window.FIVE_CENTERS_CLAIM || defaultClaim());
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', boot);
    } else { boot(); }
  }
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
