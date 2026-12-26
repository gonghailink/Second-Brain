/* Unified intent router tests. Run: node test_intent.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const I = require('../public/js/intent.js');

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('ok', name); };

ok('default is my-brain chat', () => {
  const r = I.parseIntent('今天大脑有什么新发现？');
  assert.strictEqual(r.kind, 'chat');
  assert.deepStrictEqual(I.route(r).action, 'chat');
  assert.strictEqual(I.route(r).target, 'my-brain');
});
ok('empty is chat empty, routes nowhere', () => {
  const r = I.parseIntent('  ');
  assert.strictEqual(r.empty, true);
  assert.strictEqual(I.route(r).action, 'none');
});
ok('music video map with slots route to cards', () => {
  for (const [text, kind, query] of [
    ['我想听周杰伦的歌', 'music', '周杰伦'],
    ['看视频 星际穿越预告', 'video', '星际穿越'],
    ['导航去机场', 'map', '机场'],
    ['附近的咖啡店', 'map', '咖啡店']
  ]) {
    const r = I.parseIntent(text);
    assert.strictEqual(r.kind, kind, text);
    assert.strictEqual(r.query, query, text);
    assert.strictEqual(I.route(r).action, 'card', text);
  }
});
ok('video word beats music shell', () => {
  assert.strictEqual(I.parseIntent('看周杰伦的视频').kind, 'video');
});
ok('no slot asks, never invents', () => {
  for (const [text, kind] of [['听歌', 'music'], ['看视频', 'video'], ['导航', 'map']]) {
    const r = I.parseIntent(text);
    assert.strictEqual(r.kind, kind, text);
    assert.strictEqual(r.needsSlot, true, text);
    assert.strictEqual(I.route(r).action, 'ask-slot', text);
    assert.ok(I.route(r).prompt.length > 0, text);
  }
});
ok('shop is membership, market is separate venue', () => {
  const shop = I.parseIntent('打开商店看会员');
  assert.strictEqual(shop.kind, 'shop');
  assert.strictEqual(shop.venue, 'shop');
  assert.strictEqual(I.route(shop).action, 'open-category');
  const buy = I.parseIntent('我想升级会员');
  assert.strictEqual(buy.kind, 'shop', 'membership goes to shop, never market');
  const market = I.parseIntent('去市场逛逛');
  assert.strictEqual(market.kind, 'market');
  assert.strictEqual(market.venue, 'market');
  assert.strictEqual(I.parseIntent('我想开店打广告').kind, 'market');
});
ok('function categories route to their major category', () => {
  for (const [text, kind, category] of [
    ['看看我的记忆', 'memory', 'bookmarks'],
    ['打开项目', 'projects', 'browse'],
    ['看看团队', 'team', 'account'],
    ['看看状态', 'status', 'tools'],
    ['打开显示设置', 'settings', 'settings'],
    ['换背景图片', 'settings', 'settings']
  ]) {
    const r = I.parseIntent(text);
    assert.strictEqual(r.kind, kind, text);
    assert.strictEqual(I.route(r).category, category, text);
  }
});
ok('voice intent routes to voice', () => {
  const r = I.parseIntent('用语音说');
  assert.strictEqual(r.kind, 'voice');
  assert.strictEqual(I.route(r).action, 'voice');
});
ok('matrix stays locked for everyone', () => {
  const r = I.parseIntent('打开矩阵社交');
  assert.strictEqual(r.kind, 'matrix');
  assert.strictEqual(r.locked, true);
  assert.strictEqual(I.route(r).action, 'locked');
});
ok('controls recognized, refusal is not a request', () => {
  assert.strictEqual(I.parseIntent('暂停').action, 'pause');
  assert.strictEqual(I.parseIntent('下一首').action, 'next');
  assert.strictEqual(I.parseIntent('别放歌了').action, 'pause');
  const no = I.parseIntent('不要听歌了');
  assert.strictEqual(no.kind, 'chat');
  assert.strictEqual(no.negated, true);
});
ok('either-or ambiguity asks instead of guessing', () => {
  const r = I.parseIntent('听歌还是看视频');
  assert.strictEqual(r.needsClarify, true);
  assert.ok(r.candidates.includes('music'));
  assert.ok(r.candidates.includes('video'));
  assert.strictEqual(I.route(r).action, 'clarify');
});
ok('chips keep my-brain first, locked chip disabled', () => {
  const html = I.chipsHTML();
  assert.ok(html.indexOf('data-intent-chip="chat"') < html.indexOf('data-intent-chip="music"'));
  for (const k of ['music', 'video', 'map', 'voice', 'shop', 'market']) {
    assert.ok(html.includes(`data-intent-chip="${k}"`), k);
  }
  assert.ok(I.chipsHTML(['matrix']).includes('aria-disabled="true"'));
  assert.strictEqual(I.chipsHTML(['nope']), '');
});
ok('css never hides brain stars chat input', () => {
  const css = I.cssText();
  assert.ok(!/#brain|#starfield|#composer|#input|#chat/.test(css), css);
  assert.ok(!/display\s*:\s*none/.test(
    css.replace('#intentDock::-webkit-scrollbar{display:none}', '')));
});
ok('agrees with intent_media on smart three', () => {
  const M = require('../public/js/intent_media.js');
  for (const text of ['听周杰伦的歌', '看视频 星际穿越预告', '导航去机场',
                      '听歌', '暂停', '今天大脑有什么新发现？']) {
    assert.strictEqual(I.parseIntent(text).kind, M.parseIntent(text).kind, text);
  }
});
ok('public face clean, no invented price', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'intent.js'), 'utf8');
  const publicText = Object.values(I.INTENTS)
    .map(x => x.name + x.prompt + x.example).join('');
  assert.ok(!/八维/.test(publicText));
  assert.ok(!/price\s*=\s*[0-9]/.test(src), 'price stays null');
  assert.ok(!/https?:\/\//.test(src), 'no external link');
});

console.log(`\n${n}/${n} OK`);
