/* 玻璃模板代码件测试：node test_glass_templates.js（零依赖）
 * 钉死六模板数值与双端原型一致，任一端改数值未同步本件即红。 */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const G = require('../public/js/glass_templates.js');

let n = 0;
function ok(name, fn) { fn(); n++; console.log('ok -', name); }

ok('六模板顺序与默认全透明', () => {
  assert.deepStrictEqual(G.TEMPLATES.map(t => t.id),
    ['crystal', 'clear', 'glass', 'nebula', 'aurora', 'solid']);
  assert.strictEqual(G.DEFAULT_TEMPLATE, 'crystal');
  assert.deepStrictEqual(G.TEMPLATES.map(t => t.name),
    ['全透明', '清透', '磨砂玻璃', '星云', '极光', '实底']);
});

ok('未知模板回默认，浓度夹 40-160', () => {
  assert.strictEqual(G.normalizeTemplate('nope'), 'crystal');
  assert.strictEqual(G.normalizeTemplate(null), 'crystal');
  assert.strictEqual(G.clampDensity(10), 40);
  assert.strictEqual(G.clampDensity(999), 160);
  assert.strictEqual(G.clampDensity('abc'), 100);
  assert.strictEqual(G.clampDensity(87.6), 88);
});

ok('默认全透明 100% 变量对原型 :root', () => {
  const v = G.computeVars('crystal', 100);
  assert.strictEqual(v['--g1'], '0.030');
  assert.strictEqual(v['--g2'], '0.015');
  assert.strictEqual(v['--panel-a'], '0.060');
  assert.strictEqual(v['--blur'], '3px');
  assert.strictEqual(v['--edge-a'], '0.3');
});

ok('浓度等比缩放且封顶 1', () => {
  assert.strictEqual(G.computeVars('glass', 50)['--g1'], '0.080');
  assert.strictEqual(G.computeVars('glass', 160)['--on1'], '0.960');
  assert.strictEqual(G.computeVars('nebula', 160)['--me1'], '0.768');
});

ok('实底不缩放', () => {
  assert.strictEqual(G.computeVars('solid', 40)['--g1'], '0.940');
  assert.strictEqual(G.computeVars('solid', 160)['--g1'], '0.940');
  assert.strictEqual(G.computeVars('solid', 100)['--blur'], '0px');
});

ok('星云/极光色调对原型', () => {
  assert.strictEqual(G.computeVars('nebula', 100)['--t1'], '196 181 253');
  assert.strictEqual(G.computeVars('aurora', 100)['--t2'], '45 212 191');
  assert.strictEqual(G.computeVars('solid', 100)['--t1'], '8 22 48');
});

ok('偏好存取与坏存档回默认', () => {
  const store = { m: {}, getItem(k) { return k in this.m ? this.m[k] : null; },
    setItem(k, v) { this.m[k] = String(v); } };
  assert.deepStrictEqual(G.loadPreference(store), { template: 'crystal', density: 100 });
  G.savePreference(store, { template: 'aurora', density: 130 });
  assert.deepStrictEqual(G.loadPreference(store), { template: 'aurora', density: 130 });
  store.m['nexus-display'] = 'bogus'; store.m['nexus-density'] = '9999';
  assert.deepStrictEqual(G.loadPreference(store), { template: 'crystal', density: 160 });
  const broken = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  assert.deepStrictEqual(G.loadPreference(broken), { template: 'crystal', density: 100 });
  assert.strictEqual(G.savePreference(broken, { template: 'clear', density: 80 }), false);
});

ok('applyGlass 落假 DOM：dataset/变量/按钮/滑杆', () => {
  const vars = {};
  const btns = G.TEMPLATES.map(t => ({ dataset: { display: t.id }, attrs: {},
    classList: { on: false, toggle(c, v) { if (c === 'on') this.on = v; } },
    setAttribute(k, v) { this.attrs[k] = v; } }));
  const slider = {}, label = {};
  const doc = {
    documentElement: { dataset: {}, style: { setProperty(k, v) { vars[k] = v; } } },
    querySelectorAll: () => btns,
    getElementById: id => (id === 'density' ? slider : label)
  };
  const out = G.applyGlass({ template: 'glass', density: 120 }, doc, null);
  assert.deepStrictEqual(out, { template: 'glass', density: 120 });
  assert.strictEqual(doc.documentElement.dataset.display, 'glass');
  assert.strictEqual(vars['--g1'], '0.192');
  assert.strictEqual(btns[2].classList.on, true);
  assert.strictEqual(btns[0].classList.on, false);
  assert.strictEqual(String(btns[2].attrs['aria-checked']), 'true');
  assert.strictEqual(slider.disabled, false);
  assert.strictEqual(label.textContent, '120%');
  G.applyGlass({ template: 'solid', density: 120 }, doc, null);
  assert.strictEqual(slider.disabled, true);
});

ok('双端原型数值不漂移（BASE alpha + CSS 变量逐字）', () => {
  const dir = path.join(__dirname, '..');
  for (const f of ['cockpit-final-prototype.html', 'cockpit-desktop-prototype.html']) {
    const html = fs.readFileSync(path.join(dir, f), 'utf8');
    for (const t of G.TEMPLATES) {
      const m = html.match(new RegExp(`${t.id}:\\{([^}]*)\\}`));
      assert.ok(m, `${f} 缺 BASE ${t.id}`);
      const parsed = {};
      m[1].split(',').forEach(kv => { const [k, v] = kv.split(':'); parsed[k] = Number(v); });
      assert.deepStrictEqual(parsed, t.alpha, `${f} BASE 数值漂移 ${t.id}`);
      if (t.id !== 'crystal') {
        assert.ok(html.includes(`html[data-display="${t.id}"]`), `${f} 缺 CSS ${t.id}`);
        assert.ok(html.includes(`--blur:${t.blur};--sat:${t.sat}`), `${f} blur/sat ${t.id}`);
      }
    }
    assert.ok(html.includes("localStorage.getItem('nexus-display')"), `${f} 存储键`);
    assert.ok(html.includes('min="40" max="160"'), `${f} 浓度范围`);
  }
});

ok('无外链无版面属性', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'glass_templates.js'), 'utf8');
  assert.ok(!/https?:\/\//.test(src), '外链');
  assert.ok(!/width|height|position|margin|padding/.test(src.replace(/\/\*[\s\S]*?\*\//g, '')), '版面属性');
});

console.log(`\n${n}/${n} OK`);
