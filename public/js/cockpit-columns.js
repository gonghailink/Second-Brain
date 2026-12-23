// Cockpit column icon entries: all 20 columns registered, matching
// the backend UI_WHITELIST in src/lib/cockpit-ui-api-core.ts (test
// pins the two lists together so they cannot drift). Columns whose
// panel face is wired on the home screen scroll to their section;
// the rest honestly report the panel face as pending — an entry
// never fakes a working column. No fetch, no polling, no keys.
(function (global) {
  'use strict';

  var COLUMNS = [
    { id: 'admin-superset', label: '管理员', icon: 'ti-shield-check', target: 'cockpit-admin-wrap' },
    { id: 'audit', label: '审计', icon: 'ti-list-search', target: 'cockpit-audit-wrap' },
    { id: 'auth', label: '账号', icon: 'ti-user-circle', target: 'cockpit-auth-wrap' },
    { id: 'backup', label: '备份', icon: 'ti-database-export', target: 'cockpit-backup-wrap' },
    { id: 'brain-article', label: '大脑', icon: 'ti-brain', target: 'cockpit-brain-wrap' },
    { id: 'call-placeholder', label: '通话', icon: 'ti-phone', target: 'cockpit-call-wrap' },
    { id: 'chart', label: '线图', icon: 'ti-chart-line', target: 'cockpit-chart-section' },
    { id: 'collab-chat', label: '协同', icon: 'ti-messages', target: 'cockpit-collab-wrap' },
    { id: 'collection', label: '采集', icon: 'ti-radar-2', target: 'cockpit-collection-wrap' },
    { id: 'data-sale', label: '数据售卖', icon: 'ti-database-dollar', target: 'cockpit-data-sale-wrap' },
    { id: 'developer-ecosystem', label: '开发者', icon: 'ti-code', target: 'cockpit-developer-wrap' },
    { id: 'erp', label: '工单', icon: 'ti-clipboard-list', target: 'cockpit-erp-wrap' },
    { id: 'guanshi', label: '观势', icon: 'ti-eye', target: 'cockpit-guanshi-wrap' },
    { id: 'health', label: '健康', icon: 'ti-heartbeat', target: 'cockpit-health-wrap' },
    { id: 'junshi', label: '军师', icon: 'ti-chess-knight', target: 'cockpit-junshi-wrap' },
    { id: 'matrix-social', label: '矩阵社交', icon: 'ti-users-group', target: 'cockpit-matrix-wrap' },
    { id: 'membership-switch', label: '会员套餐', icon: 'ti-crown', target: 'cockpit-membership-packages-wrap' },
    { id: 'notification', label: '通知', icon: 'ti-bell', target: 'cockpit-notification-wrap' },
    { id: 'semantic-column', label: '语义', icon: 'ti-search', target: 'cockpit-semantic-wrap' },
    { id: 'user-data-sovereignty', label: '数据主权', icon: 'ti-lock', target: 'cockpit-consent-wrap' },
  ];

  function entryPlan(id) {
    for (var i = 0; i < COLUMNS.length; i++) {
      if (COLUMNS[i].id === id) {
        if (COLUMNS[i].target) return { action: 'scroll', target: COLUMNS[i].target };
        return {
          action: 'pending',
          message: COLUMNS[i].label + '栏目入口已登记，面板面待接',
        };
      }
    }
    return null;
  }

  function mount(doc) {
    var nav = doc.getElementById('cockpit-column-entries');
    if (!nav) return 0;
    var msg = doc.getElementById('cockpit-column-msg');
    var present = {};
    var existing = nav.querySelectorAll('[data-column-entry]');
    for (var e = 0; e < existing.length; e++) {
      present[existing[e].getAttribute('data-column-entry')] = true;
    }
    // The static membership button predates the registry id.
    if (present.membership) present['membership-switch'] = true;
    var added = 0;
    COLUMNS.forEach(function (col) {
      if (present[col.id]) return;
      var btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'cockpit-column-entry';
      btn.setAttribute('data-column-entry', col.id);
      var icon = doc.createElement('i');
      icon.className = 'ti ' + col.icon;
      icon.setAttribute('aria-hidden', 'true');
      var label = doc.createElement('span');
      label.textContent = col.label;
      btn.appendChild(icon);
      btn.appendChild(label);
      btn.addEventListener('click', function () {
        var plan = entryPlan(col.id);
        if (!plan) return;
        if (plan.action === 'scroll') {
          var el = doc.getElementById(plan.target);
          if (el && el.scrollIntoView) {
            var reduce = global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches;
            el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
          }
        } else if (msg) {
          msg.textContent = plan.message;
        }
      });
      nav.appendChild(btn);
      added++;
    });
    return added;
  }

  global.CockpitColumns = { COLUMNS: COLUMNS, entryPlan: entryPlan, mount: mount };

  if (global.document) {
    if (global.document.readyState === 'loading') {
      global.document.addEventListener('DOMContentLoaded', function () {
        mount(global.document);
      });
    } else {
      mount(global.document);
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
