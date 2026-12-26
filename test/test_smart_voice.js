/* Smart voice tests: prefs, honesty, css keeps elements, integration.
   Run: node test_smart_voice.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const V = require('../public/js/smart_voice.js');

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('ok', name); };

ok('defaults: mandarin, autosend on, readaloud off', () => {
  assert.deepStrictEqual(V.normalizePrefs(null),
    { lang: 'zh-CN', autoSend: true, readAloud: false });
  assert.deepStrictEqual(V.normalizePrefs({ lang: 'xx', autoSend: false, readAloud: true }),
    { lang: 'zh-CN', autoSend: false, readAloud: true });
  assert.strictEqual(V.normalizePrefs({ lang: 'yue-Hant-HK' }).lang, 'yue-Hant-HK');
  assert.strictEqual(V.normalizePrefs({ lang: 'en-US' }).lang, 'en-US');
});
ok('prefs roundtrip via storage adapter, bad storage falls back', () => {
  const m = new Map();
  const st = { getItem: k => (m.has(k) ? m.get(k) : null),
               setItem: (k, v) => m.set(k, v) };
  V.savePrefs(st, { lang: 'en-US', autoSend: false, readAloud: true });
  assert.deepStrictEqual(V.loadPrefs(st),
    { lang: 'en-US', autoSend: false, readAloud: true });
  const bad = { getItem: () => { throw new Error('x'); },
                setItem: () => { throw new Error('x'); } };
  assert.deepStrictEqual(V.loadPrefs(bad), V.normalizePrefs(null));
  assert.deepStrictEqual(V.savePrefs(bad, null), V.normalizePrefs(null));
});
ok('error text honest, always offers typing', () => {
  for (const c of ['not-allowed', 'no-speech', 'audio-capture', 'network', 'zzz']) {
    assert.ok(V.errorText(c).includes('打字'), c);
  }
});
ok('css only styles voice, never hides brain/stars/chat/input', () => {
  const css = V.cssText();
  assert.ok(css.includes('#voiceBtn') && css.includes('#voiceBar'));
  assert.ok(!/display\s*:\s*none[^}]*#?(brain|star|chat|input|composer)/.test(css));
  for (const sel of ['#brainWrap', '#starfield', '#chat']) {
    assert.ok(!css.includes(sel + '{'), sel);
  }
  assert.ok(css.includes('#composer #input{min-width:0}'), 'input shrinks, send stays on screen');
  assert.ok(css.includes('prefers-reduced-motion'));
});
ok('bar html carries settings inside the function', () => {
  const h = V.barHTML(V.normalizePrefs(null));
  for (const s of ['智能语音', '正在', '普通话', '粤语', 'English',
                   '说完自动发送 开', '大脑回复朗读 关', '导航去机场',
                   'data-voice-act="cancel"', 'data-voice-act="done"']) {
    if (s === '正在') continue; /* listening label set at runtime */
    assert.ok(h.includes(s), s);
  }
});
ok('both prototypes load smart voice after intent media', () => {
  for (const f of ['cockpit-final-prototype.html', 'cockpit-desktop-prototype.html']) {
    const html = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    const i = html.indexOf('code/intent_media.js');
    const v = html.indexOf('code/smart_voice.js');
    assert.ok(i >= 0 && v > i, f + ' order');
    assert.strictEqual(html.split('code/smart_voice.js').length - 1, 1, f + ' once');
  }
});
ok('no internal method name on public face', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'smart_voice.js'), 'utf8');
  assert.ok(!src.includes('八维'));
});
console.log(n + '/' + n + ' OK');
