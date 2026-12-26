/* bg_image 测试：node test_bg_image.js（零依赖） */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const B = require('../public/js/bg_image.js');
let n = 0;
function ok(name, fn) { fn(); n++; console.log('ok', name); }

ok('默认简朴星星，未知/空回默认', () => {
  assert.strictEqual(B.DEFAULT_CHOICE, 'default');
  assert.strictEqual(B.normalize(null), 'default');
  assert.strictEqual(B.normalize('upload'), 'default');
  assert.strictEqual(B.normalize('bogus'), 'default');
  assert.strictEqual(B.normalize('holo'), 'holo');
});
ok('四选齐，标签对版', () => {
  assert.deepStrictEqual(B.CHOICES, ['default', 'holo', 'nebula', 'aurora']);
  assert.strictEqual(B.LABELS.default, '默认这张');
  assert.strictEqual(B.LABELS.holo, '全息');
});
ok('换图保留元素标记恒真', () => {
  for (const c of B.CHOICES) assert.strictEqual(B.compute(c).keepElements, true);
  assert.strictEqual(B.compute('holo').asset, 'holo-cockpit-bg.jpg');
  assert.strictEqual(B.compute('default').asset, null);
});
ok('上传占位不换背景不开通', () => {
  const r = B.select('nebula', 'upload');
  assert.strictEqual(r.choice, 'nebula');
  assert.strictEqual(r.changed, false);
  assert.strictEqual(r.uploadOpen, false);
  assert.ok(r.note.includes('即将开放') && r.note.includes('当前背景不变'));
});
ok('点选切换与同选不变', () => {
  assert.deepStrictEqual([B.select('default', 'aurora').choice, B.select('default', 'aurora').changed], ['aurora', true]);
  assert.strictEqual(B.select('holo', 'holo').changed, false);
  assert.strictEqual(B.select('holo', 'bogus').choice, 'default');
});
ok('css 只换背景层，不藏星星大脑聊天', () => {
  const css = B.cssText();
  assert.ok(css.includes('html[data-bg="holo"] #stage'));
  assert.ok(css.includes('holo-cockpit-bg.jpg'));
  assert.ok(!/display\s*:\s*none|visibility\s*:\s*hidden/.test(css));
  assert.ok(!/#stars|#brain|#chat|#composer/.test(css));
});
ok('素材路径可注入', () => {
  assert.ok(B.cssText('/img/').includes("url('/img/holo-cockpit-bg.jpg')"));
});
ok('偏好存取双端同键，坏档回默认', () => {
  const m = new Map();
  const st = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  assert.strictEqual(B.loadPreference(st), 'default');
  B.savePreference(st, 'aurora');
  assert.strictEqual(m.get('nexus-bg-image'), 'aurora');
  assert.strictEqual(B.loadPreference(st), 'aurora');
  const bad = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); } };
  assert.strictEqual(B.loadPreference(bad), 'default');
  assert.strictEqual(B.savePreference(bad, 'holo'), 'holo');
});
ok('applyBg 假 DOM 只改 data-bg 与选中态', () => {
  const btns = B.CHOICES.concat('upload').map(c => ({
    dataset: { bgChoice: c }, attrs: { role: c === 'upload' ? null : 'radio' },
    classList: { s: new Set(), toggle(k, v) { v ? this.s.add(k) : this.s.delete(k); } },
    getAttribute(k) { return this.attrs[k]; }, setAttribute(k, v) { this.attrs[k] = v; }
  }));
  const note = { textContent: '' };
  const doc = { documentElement: { dataset: {} },
    querySelectorAll: () => btns, getElementById: () => note };
  B.applyBg(doc, 'nebula');
  assert.strictEqual(doc.documentElement.dataset.bg, 'nebula');
  assert.ok(btns[2].classList.s.has('on') && btns[2].attrs['aria-checked'] === 'true');
  assert.ok(!btns[4].classList.s.has('on'));
  assert.ok(note.textContent.includes('星云'));
});
ok('bindBg 点击切换/上传占位/解绑', () => {
  const btns = ['default', 'holo', 'upload'].map(c => ({
    dataset: { bgChoice: c }, attrs: { role: 'radio' },
    classList: { toggle() {} }, getAttribute(k) { return this.attrs[k]; }, setAttribute(k, v) { this.attrs[k] = v; }
  }));
  const note = { textContent: '' };
  const doc = { documentElement: { dataset: {} }, querySelectorAll: () => btns, getElementById: () => note };
  const m = new Map(); const st = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  const h = B.bindBg(doc, st);
  assert.strictEqual(h.getChoice(), 'default');
  btns[1].onclick(); assert.strictEqual(h.getChoice(), 'holo');
  assert.strictEqual(m.get('nexus-bg-image'), 'holo');
  btns[2].onclick(); assert.strictEqual(h.getChoice(), 'holo');
  assert.ok(note.textContent.includes('即将开放'));
  h.unbind(); assert.strictEqual(btns[1].onclick, null);
});
ok('与双端原型口径防漂移', () => {
  for (const f of ['cockpit-desktop-prototype.html', 'cockpit-final-prototype.html']) {
    const html = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    assert.ok(html.includes('nexus-bg-image'), f);
    assert.ok(html.includes('holo-cockpit-bg.jpg'), f);
    for (const c of B.CHOICES) assert.ok(html.includes('data-bg-choice="' + c + '"'), f + ' ' + c);
  }
});
ok('无外链无内部方法名', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'bg_image.js'), 'utf8');
  assert.ok(!/https?:\/\//.test(src));
  assert.ok(!src.includes('八维'));
});
console.log(n + '/' + n + ' OK');
