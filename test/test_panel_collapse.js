/* panel_collapse 测试：node test_panel_collapse.js（零依赖） */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const P = require('../public/js/panel_collapse.js');
let n = 0;
function ok(name, fn) { fn(); n++; console.log('ok -', name); }

ok('默认双开', () => {
  assert.deepStrictEqual(P.normalize(), { left: 'open', right: 'open' });
  assert.strictEqual(P.compute().bothOpen, true);
  assert.strictEqual(P.DEFAULT_STATE, 'open');
});
ok('未知值回默认开', () => {
  assert.deepStrictEqual(P.normalize({ left: 'x', right: 1 }), { left: 'open', right: 'open' });
  assert.strictEqual(P.normalizeState(undefined), 'open');
});
ok('两侧独立翻转', () => {
  assert.strictEqual(P.toggleState('open'), 'collapsed');
  assert.strictEqual(P.toggleState('collapsed'), 'open');
  const c = P.compute({ left: 'collapsed', right: 'open' });
  assert.strictEqual(c.left.open, false); assert.strictEqual(c.right.open, true);
  assert.strictEqual(c.bothCollapsed, false);
  assert.strictEqual(P.compute({ left: 'collapsed', right: 'collapsed' }).bothCollapsed, true);
});
ok('圆钮字形与标签', () => {
  assert.strictEqual(P.computeSide('left', 'open').glyph, '‹');
  assert.strictEqual(P.computeSide('left', 'collapsed').glyph, '›');
  assert.strictEqual(P.computeSide('right', 'open').glyph, '›');
  assert.strictEqual(P.computeSide('right', 'collapsed').glyph, '‹');
  assert.strictEqual(P.computeSide('left', 'open').label, '收起左栏');
  assert.strictEqual(P.computeSide('right', 'collapsed').label, '展开右栏');
});
ok('收起贴边10px圆钮44px', () => {
  const c = P.computeSide('left', 'collapsed');
  assert.strictEqual(c.edgePx, 10); assert.strictEqual(c.togglePx, 44);
  assert.strictEqual(P.computeSide('left', 'open').edgePx, null);
  assert.strictEqual(c.ariaExpanded, 'false'); assert.strictEqual(c.ariaHidden, 'true');
  assert.strictEqual(c.inert, true);
});
ok('未知侧抛错', () => assert.throws(() => P.computeSide('mid', 'open'), RangeError));
ok('cssText含伸缩规则不藏背景', () => {
  const css = P.cssText();
  ['#stage.left-collapsed{--leftCol:0px}', '#stage.right-collapsed{--rightCol:0px}',
   '#stage.left-collapsed #leftToggle{left:10px}', '#stage.right-collapsed #rightToggle{right:10px}',
   'width:44px;height:44px;border-radius:50%', 'prefers-reduced-motion'].forEach(s =>
    assert.ok(css.includes(s), s));
  assert.ok(!/star|nebula|brain|#stage\{[^}]*display:none/.test(css), '不删背景元素');
});
ok('偏好存取与坏档回默认', () => {
  const m = {}; const st = { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; } };
  assert.deepStrictEqual(P.loadPreference(st), { left: 'open', right: 'open' });
  P.savePreference(st, { left: 'collapsed', right: 'open' });
  assert.strictEqual(m['nexus-panel-left'], 'collapsed');
  assert.deepStrictEqual(P.loadPreference(st), { left: 'collapsed', right: 'open' });
  const bad = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); } };
  assert.deepStrictEqual(P.loadPreference(bad), { left: 'open', right: 'open' });
  P.savePreference(bad, { left: 'collapsed' }); // 不抛
  assert.deepStrictEqual(P.loadPreference(null), { left: 'open', right: 'open' });
});
function fakeDoc() {
  const els = {};
  ['stage', 'leftPanel', 'rightPanel', 'leftToggle', 'rightToggle'].forEach(id => {
    const classes = new Set(); const listeners = {};
    els[id] = { id, attrs: {}, inert: false, title: '', textContent: '',
      classList: { toggle: (c, on) => on ? classes.add(c) : classes.delete(c),
                   contains: c => classes.has(c) },
      setAttribute(k, v) { this.attrs[k] = String(v); },
      addEventListener(t, f) { listeners[t] = f; },
      removeEventListener(t) { delete listeners[t]; },
      click() { if (listeners.click) listeners.click(); } };
  });
  return { els, getElementById: id => els[id] || null };
}
ok('applyPanels假DOM', () => {
  const d = fakeDoc();
  P.applyPanels(d, { left: 'collapsed', right: 'open' });
  assert.strictEqual(d.els.stage.classList.contains('left-collapsed'), true);
  assert.strictEqual(d.els.stage.classList.contains('right-collapsed'), false);
  assert.strictEqual(d.els.leftToggle.attrs['aria-expanded'], 'false');
  assert.strictEqual(d.els.leftToggle.textContent, '›');
  assert.strictEqual(d.els.leftPanel.attrs['aria-hidden'], 'true');
  assert.strictEqual(d.els.leftPanel.inert, true);
  assert.strictEqual(d.els.rightPanel.inert, false);
});
ok('bindPanels点击只翻一侧并存档解绑', () => {
  const d = fakeDoc(); const m = {};
  const st = { getItem: k => m[k] ?? null, setItem: (k, v) => { m[k] = v; } };
  const seen = [];
  const h = P.bindPanels(d, st, (p, side) => seen.push([p, side]));
  assert.deepStrictEqual(h.getPreference(), { left: 'open', right: 'open' });
  d.els.leftToggle.click();
  assert.deepStrictEqual(h.getPreference(), { left: 'collapsed', right: 'open' });
  assert.strictEqual(m['nexus-panel-left'], 'collapsed');
  assert.strictEqual(seen.length, 1); assert.strictEqual(seen[0][1], 'left');
  d.els.rightToggle.click();
  assert.deepStrictEqual(h.getPreference(), { left: 'collapsed', right: 'collapsed' });
  h.unbind(); d.els.leftToggle.click();
  assert.deepStrictEqual(h.getPreference(), { left: 'collapsed', right: 'collapsed' });
});
ok('与桌面原型口径防漂移', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'cockpit-desktop-prototype.html'), 'utf8');
  ['nexus-panel-left', 'nexus-panel-right'].forEach(k =>
    assert.ok(html.includes("'nexus-panel-'+side") || html.includes(k), k));
  ['left-collapsed', 'right-collapsed', 'leftToggle', 'rightToggle',
   'width:44px;height:44px'].forEach(s => assert.ok(html.includes(s), s));
});
ok('无外链无内部方法名', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'panel_collapse.js'), 'utf8');
  assert.ok(!/https?:\/\//.test(src));
  assert.ok(!/八维|判决器/.test(src));
});
console.log(n + '/' + n + ' OK');
