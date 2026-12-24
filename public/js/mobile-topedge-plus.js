/* Mobile top-edge expand + plus panel (cockpit mobile face, 2026-12-24).
 *
 * Settled shape (do not drift):
 *  - Mobile only (<=767px, same breakpoint as main.css sidebar/topbar swap).
 *    Desktop keeps the sidebar; this file renders nothing there.
 *  - Top edge: a rounded handle attached to the very top edge of
 *    #main-panel; tap expands downward with the powerful functions
 *    (screen destinations + refresh + settings), tap again collapses.
 *    It replaces nothing yet: #topbar/#navbar stay until the chair
 *    retires them after screenshot review.
 *  - Plus panel: the "+" in the bottom input row opens a sheet with
 *    EXACTLY five entries — matrix social, camera, photo, video, file.
 *    Nothing else goes in the plus (music/video/work/knowledge are
 *    intent-typed in the same box; other functions live on the top edge).
 *  - Matrix social is OFF_RESERVED: grey, locked, labelled. Tapping it
 *    only explains it is off; it never navigates and never opens a room.
 *    Opening it is a reserved ruling (switch + billing + compliance).
 *  - Camera/photo/video/file use native file inputs. There is no upload
 *    endpoint wired here: selection fires `sb-attachment` on document
 *    ({kind, file}) and, if the host defines window.onSbAttachment, calls
 *    it; otherwise the file name is appended to the active input so the
 *    pick is never silently lost. Wiring a real upload is a later slice.
 *
 * Host interfaces reused (already in public/): switchTab(tab) in
 * js/nav.js, refreshAll() in js/refresh.js, openMenu() in js/settings.js.
 * No new backend, no credentials, price=null, not deployed by itself.
 */
(function (global) {
  'use strict';

  var MOBILE_MAX_WIDTH = 767;

  // The plus sheet, frozen at five. Order is the settled order.
  var PLUS_ITEMS = [
    { id: 'matrix-social', label: 'Matrix social', icon: 'ti-users-group', locked: true },
    { id: 'camera', label: 'Camera', icon: 'ti-camera', accept: 'image/*', capture: 'environment' },
    { id: 'photo', label: 'Photo', icon: 'ti-photo', accept: 'image/*' },
    { id: 'video', label: 'Video', icon: 'ti-video', accept: 'video/*' },
    { id: 'file', label: 'File', icon: 'ti-file', accept: '*/*' },
  ];

  // Top-edge expand: powerful functions, reusing existing destinations.
  var TOPEDGE_ITEMS = [
    { id: 'home', label: 'Home', icon: 'ti-home', action: 'tab' },
    { id: 'memories', label: 'Memories', icon: 'ti-stack-2', action: 'tab' },
    { id: 'projects', label: 'Projects', icon: 'ti-folders', action: 'tab' },
    { id: 'team', label: 'Team', icon: 'ti-users-group', action: 'tab' },
    { id: 'refresh', label: 'Refresh', icon: 'ti-refresh', action: 'refresh' },
    { id: 'settings', label: 'Settings', icon: 'ti-settings', action: 'settings' },
  ];

  function isMobileWidth(width) {
    return typeof width === 'number' && width <= MOBILE_MAX_WIDTH;
  }

  // Pure toggle state machine, unit-tested without a DOM.
  function nextPanelState(state, event) {
    var s = { topEdge: !!state.topEdge, plus: !!state.plus };
    if (event === 'toggle-topedge') {
      s.topEdge = !s.topEdge;
      if (s.topEdge) s.plus = false;
    } else if (event === 'toggle-plus') {
      s.plus = !s.plus;
      if (s.plus) s.topEdge = false;
    } else if (event === 'close-all' || event === 'navigate' || event === 'pick') {
      s.topEdge = false;
      s.plus = false;
    }
    return s;
  }

  function plusItem(id) {
    for (var i = 0; i < PLUS_ITEMS.length; i++) {
      if (PLUS_ITEMS[i].id === id) return PLUS_ITEMS[i];
    }
    return null;
  }

  var api = {
    MOBILE_MAX_WIDTH: MOBILE_MAX_WIDTH,
    PLUS_ITEMS: PLUS_ITEMS,
    TOPEDGE_ITEMS: TOPEDGE_ITEMS,
    isMobileWidth: isMobileWidth,
    nextPanelState: nextPanelState,
    plusItem: plusItem,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.MobileTopEdgePlus = api;
  if (typeof document === 'undefined') return;

  var state = { topEdge: false, plus: false };
  var els = {};

  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }

  function applyState() {
    if (els.topPanel) {
      els.topPanel.classList.toggle('open', state.topEdge);
      els.topHandle.setAttribute('aria-expanded', String(state.topEdge));
    }
    if (els.plusPanel) {
      els.plusPanel.classList.toggle('open', state.plus);
      document.querySelectorAll('.sb-plus-btn').forEach(function (b) {
        b.setAttribute('aria-expanded', String(state.plus));
      });
    }
    if (els.scrim) els.scrim.classList.toggle('open', state.topEdge || state.plus);
  }

  function dispatch(event) {
    state = nextPanelState(state, event);
    applyState();
  }

  function onTopEdgeAction(item) {
    dispatch('navigate');
    if (item.action === 'tab' && typeof global.switchTab === 'function') global.switchTab(item.id);
    else if (item.action === 'refresh' && typeof global.refreshAll === 'function') global.refreshAll();
    else if (item.action === 'settings' && typeof global.openMenu === 'function') global.openMenu();
  }

  function onAttachment(kind, file) {
    if (!file) return;
    var detail = { kind: kind, file: file };
    document.dispatchEvent(new CustomEvent('sb-attachment', { detail: detail }));
    if (typeof global.onSbAttachment === 'function') {
      global.onSbAttachment(detail);
      return;
    }
    // No upload wired yet: keep the pick visible in the active input
    // instead of dropping it silently.
    var input = document.getElementById('recall-input') || document.getElementById('home-field');
    if (input) {
      input.value = (input.value ? input.value + ' ' : '') + '[attachment: ' + file.name + ']';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.focus();
    }
  }

  function buildTopEdge(mainPanel) {
    var wrap = el('div', 'sb-topedge');
    var handle = el(
      'button',
      'sb-topedge-handle',
      '<span class="sb-topedge-grip" aria-hidden="true"></span>' +
        '<span class="sb-topedge-label">🧠Nexus Prime中心</span>' +
        '<i class="ti ti-chevron-down" aria-hidden="true"></i>'
    );
    handle.type = 'button';
    handle.setAttribute('aria-expanded', 'false');
    handle.setAttribute('aria-controls', 'sb-topedge-panel');
    handle.setAttribute('aria-label', 'Expand top functions');
    handle.addEventListener('click', function () { dispatch('toggle-topedge'); });

    var panel = el('div', 'sb-topedge-panel');
    panel.id = 'sb-topedge-panel';
    TOPEDGE_ITEMS.forEach(function (item) {
      var b = el('button', 'sb-topedge-item',
        '<i class="ti ' + item.icon + '" aria-hidden="true"></i><span>' + item.label + '</span>');
      b.type = 'button';
      b.dataset.topedgeId = item.id;
      b.addEventListener('click', function () { onTopEdgeAction(item); });
      panel.appendChild(b);
    });

    wrap.appendChild(handle);
    wrap.appendChild(panel);
    mainPanel.insertBefore(wrap, mainPanel.firstChild);
    els.topHandle = handle;
    els.topPanel = panel;
  }

  function buildPlusPanel() {
    var panel = el('div', 'sb-plus-panel');
    panel.id = 'sb-plus-panel';
    panel.setAttribute('role', 'menu');
    panel.setAttribute('aria-label', 'Add');
    PLUS_ITEMS.forEach(function (item) {
      var b = el('button', 'sb-plus-item' + (item.locked ? ' locked' : ''),
        '<i class="ti ' + item.icon + '" aria-hidden="true"></i><span>' + item.label + '</span>' +
        (item.locked ? '<span class="sb-plus-lock">Off · reserved</span>' : ''));
      b.type = 'button';
      b.dataset.plusId = item.id;
      if (item.locked) {
        b.setAttribute('aria-disabled', 'true');
        b.addEventListener('click', function () {
          // OFF_RESERVED: explain, never navigate, never open a room.
          var note = panel.querySelector('.sb-plus-note');
          if (note) note.textContent = 'Matrix social is off (reserved). It opens only after the switch, billing and compliance gates are ruled.';
        });
      } else {
        var input = el('input', 'sb-plus-file');
        input.type = 'file';
        input.accept = item.accept;
        if (item.capture) input.setAttribute('capture', item.capture);
        input.hidden = true;
        input.addEventListener('change', function () {
          dispatch('pick');
          onAttachment(item.id, input.files && input.files[0]);
          input.value = '';
        });
        panel.appendChild(input);
        b.addEventListener('click', function () { input.click(); });
      }
      panel.appendChild(b);
    });
    var note = el('p', 'sb-plus-note', '');
    note.setAttribute('aria-live', 'polite');
    panel.appendChild(note);
    document.body.appendChild(panel);
    els.plusPanel = panel;
  }

  function buildPlusButtons() {
    // Bottom input rows: home composer + recall input bar.
    document.querySelectorAll('.composer, .input-inner').forEach(function (row) {
      if (row.querySelector('.sb-plus-btn')) return;
      var b = el('button', 'sb-plus-btn', '<i class="ti ti-plus" aria-hidden="true"></i>');
      b.type = 'button';
      b.setAttribute('aria-label', 'Add matrix social, camera, photo, video or file');
      b.setAttribute('aria-expanded', 'false');
      b.setAttribute('aria-controls', 'sb-plus-panel');
      b.addEventListener('click', function () { dispatch('toggle-plus'); });
      row.insertBefore(b, row.firstChild);
    });
  }

  function init() {
    var mainPanel = document.getElementById('main-panel');
    if (!mainPanel || document.querySelector('.sb-topedge')) return;
    els.scrim = el('div', 'sb-panel-scrim');
    els.scrim.addEventListener('click', function () { dispatch('close-all'); });
    document.body.appendChild(els.scrim);
    buildTopEdge(mainPanel);
    buildPlusPanel();
    buildPlusButtons();
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') dispatch('close-all');
    });
    applyState();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
