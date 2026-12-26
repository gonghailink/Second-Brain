/* 大脑旋转代码件测试：node test_brain_spin.js（零依赖）
 * 钉死默认开/左转/慢24s、慢中快三档、左右真相反，
 * 并对双端原型防漂移（方向双 keyframes 为本件修正，原型待同步，明标）。 */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const B = require('../public/js/brain_spin.js');

let n = 0;
function ok(name, fn) { fn(); n++; console.log('ok -', name); }
const near = (a, b) => Math.abs(a - b) < 1e-9;

ok('默认打开自动旋转、左旋转、慢档', () => {
  assert.deepStrictEqual(B.normalize(null), { on: 'on', speed: 'slow', dir: 'left' });
  assert.deepStrictEqual(B.normalize({}), { on: 'on', speed: 'slow', dir: 'left' });
  const c = B.computeSpin(null);
  assert.strictEqual(c.animationName, 'brainSway');
  assert.strictEqual(c.durationSeconds, 24);
  assert.strictEqual(c.swayDeg, 24);
  assert.strictEqual(c.perspectivePx, 900);
});

ok('慢中快三档 24/12/6 秒，顺序即展示顺序', () => {
  assert.deepStrictEqual(B.SPEEDS.map(s => s.id), ['slow', 'mid', 'fast']);
  assert.deepStrictEqual(B.SPEEDS.map(s => s.name), ['慢', '中', '快']);
  assert.deepStrictEqual(B.SPEEDS.map(s => s.seconds), [24, 12, 6]);
  assert.strictEqual(B.computeSpin({ speed: 'mid' }).durationCss, '12s');
  assert.strictEqual(B.computeSpin({ speed: 'fast' }).durationCss, '6s');
});

ok('未知值回默认，不静默乱转', () => {
  assert.deepStrictEqual(B.normalize({ on: 'yes', speed: 'turbo', dir: 'up' }),
    { on: 'on', speed: 'slow', dir: 'left' });
  assert.strictEqual(B.normalizeOn(undefined), 'on');
  assert.strictEqual(B.normalizeSpeed(null), 'slow');
  assert.strictEqual(B.normalizeDir(''), 'left');
});

ok('关 = 无动画，角度恒正立 0', () => {
  assert.strictEqual(B.computeSpin({ on: 'off' }).animationName, 'none');
  for (const t of [0, 3, 6, 12, 100]) assert.strictEqual(B.angleAt({ on: 'off' }, t), 0);
});

ok('左旋转角度：0s 左偏-24 / 6s 正面0 / 12s 右偏+24 / 24s 回-24', () => {
  const p = { on: 'on', speed: 'slow', dir: 'left' };
  assert.ok(near(B.angleAt(p, 0), -24));
  assert.ok(near(B.angleAt(p, 6), 0));
  assert.ok(near(B.angleAt(p, 12), 24));
  assert.ok(near(B.angleAt(p, 18), 0));
  assert.ok(near(B.angleAt(p, 24), -24));
  assert.ok(B.angleAt(p, 3) < 0 && B.angleAt(p, 3) > -24, '先向左偏再摆向右');
});

ok('右旋转与左旋转逐时刻真相反（非原型 reverse 对称无-op）', () => {
  const L = { on: 'on', speed: 'slow', dir: 'left' };
  const R = { on: 'on', speed: 'slow', dir: 'right' };
  assert.ok(near(B.angleAt(R, 0), 24), '右旋转先向右偏');
  assert.ok(near(B.angleAt(R, 12), -24));
  for (const t of [0, 2, 5, 9, 15, 23]) {
    assert.ok(near(B.angleAt(R, t), -B.angleAt(L, t)), `t=${t} 反号`);
  }
  assert.strictEqual(B.computeSpin(R).animationName, 'brainSwayRight');
});

ok('速度档改变周期：快档 6s 一整摆', () => {
  const fast = { on: 'on', speed: 'fast', dir: 'left' };
  assert.ok(near(B.angleAt(fast, 1.5), 0));
  assert.ok(near(B.angleAt(fast, 3), 24));
  assert.ok(near(B.angleAt(fast, 6), -24));
  assert.ok(near(B.angleAt({ speed: 'mid' }, 6), 24), '中档半周期 6s 到右偏');
  assert.ok(near(B.angleAt(null, -5), -24), '负时刻钳到 0');
  assert.ok(near(B.angleAt(null, 'abc'), -24), '坏时刻钳到 0');
});

ok('cssText：左右立体摆、无风车平面 rotate、reduced-motion 关', () => {
  const css = B.cssText();
  assert.ok(css.includes('@keyframes brainSway{0%,100%{transform:rotateY(-24deg)}50%{transform:rotateY(24deg)}}'));
  assert.ok(css.includes('@keyframes brainSwayRight{0%,100%{transform:rotateY(24deg)}50%{transform:rotateY(-24deg)}}'));
  assert.ok(css.includes('html[data-spin="off"] #brainImg{animation:none}'));
  assert.ok(css.includes('html[data-spin-speed="slow"] #brainImg{animation-duration:24s}'));
  assert.ok(css.includes('html[data-spin-speed="mid"] #brainImg{animation-duration:12s}'));
  assert.ok(css.includes('html[data-spin-speed="fast"] #brainImg{animation-duration:6s}'));
  assert.ok(css.includes('html[data-spin-dir="right"] #brainImg{animation-name:brainSwayRight}'));
  assert.ok(css.includes('@media(prefers-reduced-motion:reduce){#brainImg{animation:none}}'));
  assert.ok(!/(^|[^Y])rotate\(/.test(css), '不得有风车平面 rotate(');
  assert.ok(!/https?:\/\//.test(css), '外链');
});

ok('偏好存取双端同键，坏存档回默认', () => {
  const store = { m: {}, getItem(k) { return k in this.m ? this.m[k] : null; },
    setItem(k, v) { this.m[k] = String(v); } };
  assert.deepStrictEqual(B.loadPreference(store), { on: 'on', speed: 'slow', dir: 'left' });
  assert.strictEqual(B.savePreference(store, { on: 'off', speed: 'fast', dir: 'right' }), true);
  assert.strictEqual(store.m['nexus-brain-spin'], 'off');
  assert.strictEqual(store.m['nexus-brain-spin-speed'], 'fast');
  assert.strictEqual(store.m['nexus-brain-spin-dir'], 'right');
  assert.deepStrictEqual(B.loadPreference(store), { on: 'off', speed: 'fast', dir: 'right' });
  store.m['nexus-brain-spin'] = 'bogus';
  store.m['nexus-brain-spin-speed'] = 'bogus';
  store.m['nexus-brain-spin-dir'] = 'bogus';
  assert.deepStrictEqual(B.loadPreference(store), { on: 'on', speed: 'slow', dir: 'left' });
  const broken = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  assert.deepStrictEqual(B.loadPreference(broken), { on: 'on', speed: 'slow', dir: 'left' });
  assert.strictEqual(B.savePreference(broken, null), false);
  assert.strictEqual(B.savePreference(null, null), false);
});

function fakeDoc() {
  const mk = dataset => ({ dataset, attrs: {}, onclick: null,
    classList: { on: false, toggle(c, v) { if (c === 'on') this.on = v; } },
    setAttribute(k, v) { this.attrs[k] = v; } });
  const groups = {
    '[data-spin]': ['on', 'off'].map(v => mk({ spin: v })),
    '[data-spin-speed]': ['slow', 'mid', 'fast'].map(v => mk({ spinSpeed: v })),
    '[data-spin-dir]': ['left', 'right'].map(v => mk({ spinDir: v }))
  };
  return { groups,
    documentElement: { dataset: {} },
    querySelectorAll: sel => groups[sel] || [] };
}

ok('applySpin 落假 DOM：dataset 三件 + 三组按钮选中态', () => {
  const doc = fakeDoc();
  const out = B.applySpin({ on: 'on', speed: 'mid', dir: 'right' }, doc, null);
  assert.deepStrictEqual(out, { on: 'on', speed: 'mid', dir: 'right' });
  assert.strictEqual(doc.documentElement.dataset.spin, 'on');
  assert.strictEqual(doc.documentElement.dataset.spinSpeed, 'mid');
  assert.strictEqual(doc.documentElement.dataset.spinDir, 'right');
  assert.strictEqual(doc.groups['[data-spin]'][0].classList.on, true);
  assert.strictEqual(doc.groups['[data-spin-speed]'][1].classList.on, true);
  assert.strictEqual(doc.groups['[data-spin-speed]'][0].classList.on, false);
  assert.strictEqual(doc.groups['[data-spin-dir]'][1].classList.on, true);
  assert.strictEqual(String(doc.groups['[data-spin-dir]'][1].attrs['aria-pressed']), 'true');
  assert.strictEqual(String(doc.groups['[data-spin-dir]'][0].attrs['aria-pressed']), 'false');
});

ok('bindSpin 点按钮改一项、存偏好、回调，解绑后不再响应', () => {
  const doc = fakeDoc();
  const store = { m: {}, getItem(k) { return k in this.m ? this.m[k] : null; },
    setItem(k, v) { this.m[k] = String(v); } };
  const seen = [];
  const unbind = B.bindSpin(null, doc, store, p => seen.push({ ...p }));
  assert.strictEqual(doc.documentElement.dataset.spinDir, 'left', '初始默认左转');
  doc.groups['[data-spin-dir]'][1].onclick(); /* 右旋转 */
  assert.strictEqual(doc.documentElement.dataset.spinDir, 'right');
  assert.strictEqual(store.m['nexus-brain-spin-dir'], 'right');
  doc.groups['[data-spin-speed]'][2].onclick(); /* 快 */
  assert.strictEqual(doc.documentElement.dataset.spinSpeed, 'fast');
  assert.strictEqual(doc.documentElement.dataset.spinDir, 'right', '改速度不丢方向');
  doc.groups['[data-spin]'][1].onclick(); /* 关 */
  assert.deepStrictEqual(seen[seen.length - 1], { on: 'off', speed: 'fast', dir: 'right' });
  unbind();
  assert.strictEqual(doc.groups['[data-spin]'][0].onclick, null);
});

ok('双端原型口径不漂移（默认/三档/摆幅/透视/存储键/按钮）', () => {
  const dir = path.join(__dirname, '..');
  for (const f of ['cockpit-final-prototype.html', 'cockpit-desktop-prototype.html']) {
    const html = fs.readFileSync(path.join(dir, f), 'utf8');
    assert.ok(html.includes('animation:brainSway 24s ease-in-out infinite'), `${f} 默认慢摆`);
    assert.ok(html.includes('@keyframes brainSway{0%,100%{transform:rotateY(-24deg)}50%{transform:rotateY(24deg)}}'),
      `${f} 摆幅 ±24`);
    assert.ok(html.includes('perspective:900px'), `${f} 透视`);
    assert.ok(html.includes('html[data-spin="off"] #brainImg{animation:none}'), `${f} 关`);
    for (const s of B.SPEEDS) {
      assert.ok(html.includes(
        `html[data-spin-speed="${s.id}"] #brainImg{animation-duration:${s.seconds}s}`),
        `${f} 速度 ${s.id}`);
      assert.ok(html.includes(`data-spin-speed="${s.id}"`), `${f} 速度按钮 ${s.id}`);
    }
    for (const d of B.DIRS) {
      assert.ok(html.includes(`data-spin-dir="${d.id}"`), `${f} 方向按钮 ${d.id}`);
    }
    assert.ok(html.includes("localStorage.getItem('nexus-brain-spin')"), `${f} 开关存储键`);
    assert.ok(html.includes("localStorage.getItem('nexus-brain-spin-speed')"), `${f} 速度存储键`);
    assert.ok(html.includes("localStorage.getItem('nexus-brain-spin-dir')"), `${f} 方向存储键`);
    assert.ok(html.includes("spinOn='on'"), `${f} 默认开`);
    assert.ok(html.includes("spinSpeed='slow'"), `${f} 默认慢`);
    assert.ok(html.includes("spinDir='left'"), `${f} 默认左转`);
    /* 方向修正待原型同步：原型仍是 reverse 对称无-op，本件双 keyframes。
     * 原型同步后此断言会红，提醒删掉这条并改钉 brainSwayRight。 */
    assert.ok(!html.includes('brainSwayRight'),
      `${f} 原型已同步方向修正，请更新本测试钉法`);
  }
});

ok('无外链无版面属性无内部方法名', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'brain_spin.js'), 'utf8');
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/https?:\/\//.test(src), '外链');
  assert.ok(!/\b(width|height|position|margin|padding|top|left)\s*:/.test(code), '版面属性');
  assert.ok(!src.includes('八维'), '公共面禁词');
});

console.log(`\n${n}/${n} OK`);
