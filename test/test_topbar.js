/* topbar 测试：node test_topbar.js（零依赖） */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const T = require('../public/js/topbar.js');
let n = 0;
function ok(name, fn) { fn(); n++; console.log('ok', name); }
const NOW = new Date('2026-12-24T10:30:00Z'); /* 纽约 05:30 / 上海 18:30 */

ok('默认🧠Nexus Prime中心+纽约，四开关全开', () => {
  const s = T.normalizeState(null);
  assert.strictEqual(s.centerName, 'Nexus Prime中心');
  assert.strictEqual(s.location, 'newyork');
  assert.deepStrictEqual(s.show, { center: true, location: true, time: true, weather: true });
  const c = T.compute(s, NOW);
  assert.strictEqual(c.centerText, '🧠Nexus Prime中心');
  assert.strictEqual(c.clockText, '05:30 12月24日 周四 · 📍纽约 · ❄️ -1°');
  assert.strictEqual(c.topbarShow, 'center,location,time,weather');
  assert.strictEqual(c.weatherExample, true);
});
ok('中心名清空回默认、超长截断、图标常在', () => {
  assert.strictEqual(T.normalizeCenter('  '), 'Nexus Prime中心');
  assert.strictEqual(T.normalizeCenter(' 我的中心 '), '我的中心');
  assert.strictEqual(T.normalizeCenter('x'.repeat(40)).length, 24);
  assert.ok(T.compute({ centerName: '我的中心' }, NOW).centerText.startsWith('🧠'));
});
ok('未知城市回纽约，城市决定时区', () => {
  assert.strictEqual(T.normalizeLocation('bogus'), 'newyork');
  assert.strictEqual(T.compute({ location: 'shanghai' }, NOW).time, '18:30');
  assert.strictEqual(T.compute({ location: 'tokyo' }, NOW).time, '19:30');
  assert.strictEqual(T.compute({ location: 'auto' }, NOW, 'Asia/Shanghai').time, '18:30');
});
ok('四开关各可隐藏，全关时钟隐藏', () => {
  const c = T.compute({ show: { center: false, location: false, time: true, weather: false } }, NOW);
  assert.strictEqual(c.centerHidden, true);
  assert.strictEqual(c.clockText, '05:30 12月24日 周四');
  const off = T.compute({ show: { center: false, location: false, time: false, weather: false } }, NOW);
  assert.strictEqual(off.clockHidden, true);
  assert.strictEqual(off.topbarShow, 'none');
});
ok('css 标题独占中栏真居中，不藏元素', () => {
  const css = T.cssText();
  assert.ok(css.includes('grid-template-columns:minmax(0,1fr) auto minmax(0,1fr)'));
  assert.ok(/#centerName\{grid-column:2;justify-self:center/.test(css));
  assert.ok(!/#stars|#brain|#chat|#composer|#stage/.test(css));
});
ok('偏好存取双端同键，坏档回默认', () => {
  const m = new Map();
  const st = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  assert.strictEqual(T.loadPreference(st).location, 'newyork');
  T.savePreference(st, { centerName: '我的中心', location: 'tokyo', show: { weather: false } });
  assert.strictEqual(m.get('nexus-center-name'), '我的中心');
  assert.strictEqual(m.get('nexus-location'), 'tokyo');
  assert.strictEqual(m.get('nexus-show-weather'), 'off');
  assert.strictEqual(m.get('nexus-show-center'), 'on');
  const back = T.loadPreference(st);
  assert.strictEqual(back.centerName, '我的中心');
  assert.strictEqual(back.show.weather, false);
  const bad = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); } };
  assert.strictEqual(T.loadPreference(bad).centerName, 'Nexus Prime中心');
  assert.strictEqual(T.savePreference(bad, {}).location, 'newyork');
});
function fakeDoc() {
  const els = {
    centerName: { textContent: '', hidden: false },
    clockInfo: { innerHTML: '', hidden: false, title: '' },
    locNote: { textContent: '' },
    centerNameInput: { value: '' },
    locSelect: { value: '' }
  };
  const btns = T.SHOW_KEYS.map(k => ({
    dataset: { topShow: k }, attrs: {},
    classList: { s: new Set(), toggle(c, v) { v ? this.s.add(c) : this.s.delete(c); } },
    setAttribute(k2, v) { this.attrs[k2] = v; }
  }));
  return { els, btns, doc: { title: '', documentElement: { dataset: {} },
    getElementById: id => els[id] || null, querySelectorAll: () => btns } };
}
ok('applyTopbar 假 DOM 只改顶栏', () => {
  const { els, btns, doc } = fakeDoc();
  T.applyTopbar(doc, { location: 'shanghai', show: { weather: false } }, NOW);
  assert.strictEqual(els.centerName.textContent, '🧠Nexus Prime中心');
  assert.strictEqual(els.clockInfo.innerHTML, '<b>18:30</b> 12月24日 周四 · 📍上海');
  assert.strictEqual(doc.documentElement.dataset.location, 'shanghai');
  assert.strictEqual(doc.documentElement.dataset.topbarShow, 'center,location,time');
  assert.ok(btns[0].classList.s.has('on') && btns[0].attrs['aria-pressed'] === 'true');
  assert.ok(!btns[3].classList.s.has('on') && btns[3].attrs['aria-pressed'] === 'false');
  assert.ok(els.locNote.textContent.includes('天气为示例'));
});
ok('bindTopbar 改名/换城/开关/走钟/解绑', () => {
  const { els, btns, doc } = fakeDoc();
  const m = new Map(); const st = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  let tick = null, cleared = false;
  const h = T.bindTopbar(doc, st, { now: () => NOW,
    setInterval: fn => { tick = fn; return 7; }, clearInterval: id => { cleared = id === 7; } });
  assert.strictEqual(h.getState().location, 'newyork');
  assert.strictEqual(els.centerNameInput.value, 'Nexus Prime中心');
  els.centerNameInput.value = '我的中心'; els.centerNameInput.oninput();
  assert.strictEqual(els.centerName.textContent, '🧠我的中心');
  assert.strictEqual(m.get('nexus-center-name'), '我的中心');
  els.locSelect.value = 'tokyo'; els.locSelect.onchange();
  assert.ok(els.clockInfo.innerHTML.includes('19:30'));
  btns[3].onclick(); /* 关天气 */
  assert.ok(!els.clockInfo.innerHTML.includes('☀️'));
  assert.strictEqual(m.get('nexus-show-weather'), 'off');
  tick(); /* 走钟一拍不报错、仍对版 */
  assert.ok(els.clockInfo.innerHTML.includes('19:30'));
  h.unbind();
  assert.strictEqual(btns[3].onclick, null);
  assert.strictEqual(els.centerNameInput.oninput, null);
  assert.strictEqual(cleared, true);
});
ok('与双端原型口径防漂移', () => {
  for (const f of ['cockpit-desktop-prototype.html', 'cockpit-final-prototype.html']) {
    const html = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    for (const k of ['nexus-center-name', 'nexus-location', 'nexus-show-center',
                     'nexus-show-location', 'nexus-show-time', 'nexus-show-weather'])
      assert.ok(html.includes(k), f + ' ' + k);
    assert.ok(html.includes('Nexus Prime中心'), f);
    assert.ok(html.includes("locKey='newyork'"), f);
    for (const k of T.SHOW_KEYS) assert.ok(html.includes('data-top-show="' + k + '"'), f + ' ' + k);
    for (const loc of Object.keys(T.LOCS)) assert.ok(html.includes(loc + ':{'), f + ' ' + loc);
  }
});
ok('无外链无内部方法名', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'topbar.js'), 'utf8');
  assert.ok(!/https?:\/\//.test(src));
  assert.ok(!src.includes('八维'));
});
console.log(n + '/' + n + ' OK');
