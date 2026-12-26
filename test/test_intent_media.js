/* Intent media tests: music/video/map recognition + card honesty.
   Run: node test_intent_media.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const M = require('../public/js/intent_media.js');

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('ok', name); };

ok('music with slot', () => {
  const r = M.parseIntent('我想听周杰伦的歌');
  assert.strictEqual(r.kind, 'music');
  assert.strictEqual(r.query, '周杰伦');
  assert.strictEqual(r.needsSlot, false);
});
ok('music play shell', () => {
  assert.deepStrictEqual(
    (({ kind, query }) => ({ kind, query }))(M.parseIntent('播放邓丽君')),
    { kind: 'music', query: '邓丽君' });
});
ok('video beats music word', () => {
  const r = M.parseIntent('看周杰伦的视频');
  assert.strictEqual(r.kind, 'video');
  assert.strictEqual(r.query, '周杰伦');
});
ok('video with title', () => {
  const r = M.parseIntent('看视频 星际穿越预告');
  assert.strictEqual(r.kind, 'video');
  assert.ok(r.query.includes('星际穿越'));
});
ok('map destination', () => {
  const r = M.parseIntent('导航去机场');
  assert.strictEqual(r.kind, 'map');
  assert.strictEqual(r.query, '机场');
});
ok('map nearby', () => {
  const r = M.parseIntent('附近的咖啡店');
  assert.strictEqual(r.kind, 'map');
  assert.strictEqual(r.query, '咖啡店');
});
ok('map how to go', () => {
  const r = M.parseIntent('去火车站怎么走');
  assert.strictEqual(r.kind, 'map');
  assert.strictEqual(r.query, '火车站');
});
ok('no slot asks, never invents', () => {
  for (const [text, kind] of [['听歌', 'music'], ['看视频', 'video'], ['导航', 'map']]) {
    const r = M.parseIntent(text);
    assert.strictEqual(r.kind, kind, text);
    assert.strictEqual(r.needsSlot, true, text);
    assert.strictEqual(r.query, '', text);
  }
});
ok('chat fallback stays my-brain', () => {
  const r = M.parseIntent('今天大脑有什么新发现？');
  assert.strictEqual(r.kind, 'chat');
});
ok('controls recognized', () => {
  assert.strictEqual(M.parseIntent('暂停').action, 'pause');
  assert.strictEqual(M.parseIntent('下一首').action, 'next');
  assert.strictEqual(M.parseIntent('开始导航').action, 'start-nav');
});
ok('empty is chat empty', () => {
  assert.strictEqual(M.parseIntent('  ').empty, true);
});
ok('cards carry example honesty, no fake real claim', () => {
  for (const kind of ['music', 'video', 'map']) {
    const html = M.cardHTML({ kind, query: '测试<目标>' });
    assert.ok(html.includes('示例'), kind);
    assert.ok(html.includes('正式版'), kind);
    assert.ok(!html.includes('<目标>'), 'escaped ' + kind);
    assert.ok(html.includes('&lt;目标&gt;'), kind);
  }
});
ok('needs-slot card asks prompt', () => {
  const html = M.cardHTML({ kind: 'map', query: '', needsSlot: true });
  assert.ok(html.includes('data-needs-slot="true"'));
  assert.ok(html.includes('要去哪里'));
});
ok('css never hides brain stars chat input', () => {
  const css = M.cssText();
  assert.ok(!/#brain|#starfield|#composer|#input/.test(css), css);
  assert.ok(css.includes('data-intent-open'), 'card expands chat upward, brain behind glass');
  assert.ok(!/display\s*:\s*none/.test(css.replace('#intentDock::-webkit-scrollbar{display:none}', '')));
});
ok('both prototypes load the module', () => {
  for (const f of ['cockpit-final-prototype.html', 'cockpit-desktop-prototype.html']) {
    const html = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    assert.ok(html.includes('code/intent_media.js'), f);
    assert.ok(html.includes('听歌'), f);
    assert.ok(html.includes('地图导航') || html.includes('导航'), f);
  }
});
ok('public face has no internal method name', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'intent_media.js'), 'utf8');
  const publicText = Object.values(M.INTENTS).map(x => x.name + x.prompt + x.example).join('');
  assert.ok(!/八维/.test(publicText));
  assert.ok(!/price\s*=\s*[0-9]/.test(src), 'price stays null, no invented price');
});

console.log(`\n${n}/${n} OK`);
