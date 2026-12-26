/* Smart home tests: TV command parsing + honest apply verdicts.
   Run: node test_smart_home.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const H = require('../public/js/smart_home.js');
const M = require('../public/js/intent_media.js');

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('ok', name); };

ok('close the TV at home parses as power_off', () => {
  const c = H.parseHomeCommand('关闭家里的电视');
  assert.strictEqual(c.kind, 'home');
  assert.strictEqual(c.action, 'power_off');
  assert.strictEqual(H.parseHomeCommand('把客厅电视关了').action, 'power_off');
  assert.strictEqual(H.parseHomeCommand('打开卧室电视').room, '卧室');
  assert.strictEqual(H.parseHomeCommand('电视开机').action, 'power_on');
});
ok('volume mute source status parse', () => {
  assert.strictEqual(H.parseHomeCommand('电视音量调大').action, 'volume_up');
  assert.strictEqual(H.parseHomeCommand('电视音量调小一点').action, 'volume_down');
  assert.strictEqual(H.parseHomeCommand('电视音量调到50').value, 50);
  assert.strictEqual(H.parseHomeCommand('电视静音').action, 'mute');
  assert.strictEqual(H.parseHomeCommand('取消电视静音').action, 'unmute');
  assert.strictEqual(H.parseHomeCommand('电视切到HDMI2').value, 'HDMI 2');
  assert.strictEqual(H.parseHomeCommand('电视开着吗').action, 'status');
  assert.strictEqual(H.parseHomeCommand('智能家居').action, 'open');
});
ok('non-home speech is not claimed', () => {
  assert.strictEqual(H.parseHomeCommand('我想听周杰伦的歌'), null);
  assert.strictEqual(H.parseHomeCommand('今天大脑有什么新发现'), null);
  assert.strictEqual(H.parseHomeCommand('导航去机场'), null);
});
ok('intent layer routes TV before media controls', () => {
  assert.strictEqual(M.parseIntent('关闭家里的电视').kind, 'home');
  assert.strictEqual(M.parseIntent('暂停电视').kind, 'home');
  assert.strictEqual(M.parseIntent('我想听周杰伦的歌').kind, 'music');
  assert.strictEqual(M.parseIntent('看视频 星际穿越预告').kind, 'video');
});
ok('power off applies with undo, already-off is honest', () => {
  const r = H.applyCommand(H.EXAMPLE_TV, H.parseHomeCommand('关闭客厅电视'), null);
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.state.power, false);
  assert.strictEqual(r.undo.action, 'power_on');
  assert.ok(r.message.includes('示例设备'));
  const again = H.applyCommand(r.state, H.parseHomeCommand('关闭客厅电视'), null);
  assert.strictEqual(again.already, true);
  const back = H.applyCommand(r.state, r.undo, null);
  assert.strictEqual(back.state.power, true);
});
ok('confirm-off preference gates the command', () => {
  const cmd = H.parseHomeCommand('关闭客厅电视');
  const r = H.applyCommand(H.EXAMPLE_TV, cmd, { confirmOff: true });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.reason, 'needs_confirm');
  assert.strictEqual(r.state.power, true, 'not off before confirmation');
  const yes = H.applyCommand(H.EXAMPLE_TV, cmd, { confirmOff: true }, { confirmed: true });
  assert.strictEqual(yes.state.power, false);
});
ok('not connected never pretends to control', () => {
  const r = H.applyCommand(H.EXAMPLE_TV, H.parseHomeCommand('关闭客厅电视'),
    { connectedExample: false });
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.reason, 'not_connected');
  assert.strictEqual(r.state.power, true, 'state untouched');
  assert.ok(r.message.includes('还没连接'));
  const html = H.cardHTML({ state: H.EXAMPLE_TV, prefs: { connectedExample: false },
    message: r.message });
  assert.ok(html.includes('未连接'));
  assert.ok(html.includes('不冒充已控制'));
  assert.ok(html.includes('怎么接'));
});
ok('volume clamps and needs power', () => {
  const up = H.applyCommand(H.EXAMPLE_TV, H.parseHomeCommand('电视音量调大'), null);
  assert.strictEqual(up.state.volume, 37);
  const max = H.applyCommand({ ...H.EXAMPLE_TV, volume: 98 },
    H.parseHomeCommand('电视音量调大'), null);
  assert.strictEqual(max.state.volume, 100);
  const off = H.applyCommand({ ...H.EXAMPLE_TV, power: false },
    H.parseHomeCommand('电视音量调大'), null);
  assert.strictEqual(off.ok, false);
  assert.strictEqual(off.reason, 'power_off');
});
ok('prefs mirror function-page settings both ways', () => {
  const p = H.prefsFromFuncSettings({ smarthome: [1, 1, 1] });
  assert.deepStrictEqual(p, { connectedExample: false, confirmOff: true, readback: false });
  const back = H.funcSettingsFromPrefs({ other: [0] }, p);
  assert.deepStrictEqual(back.smarthome, [1, 1, 1]);
  assert.deepStrictEqual(back.other, [0], 'other functions untouched');
  assert.deepStrictEqual(H.prefsFromFuncSettings(null), H.DEFAULT_PREFS);
});
ok('card carries example honesty and settings', () => {
  const html = H.cardHTML({ state: { ...H.EXAMPLE_TV, power: false },
    prefs: null, message: '已关闭客厅电视（示例设备）。' });
  assert.ok(html.includes('data-intent="home"'));
  assert.ok(html.includes('data-power="off"'));
  assert.ok(html.includes('示例设备'));
  assert.ok(html.includes('未连真电视'));
  assert.ok(html.includes('重新打开'), 'undo path on the card');
  assert.ok(html.includes('智能家居设置'));
  assert.ok(html.includes('关机先确认'));
});
ok('css never hides brain stars chat input', () => {
  const css = H.cssText() + M.cssText();
  assert.ok(!/#brain|#starfield|#composer|#input/.test(css));
});
ok('both prototypes load smart home before intent media', () => {
  for (const f of ['cockpit-final-prototype.html', 'cockpit-desktop-prototype.html']) {
    const html = fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
    assert.ok(html.indexOf('code/smart_home.js') > -1, f);
    assert.ok(html.indexOf('code/smart_home.js') < html.indexOf('code/intent_media.js'), f);
    assert.ok(html.includes('智能家居'), f);
    assert.ok(html.includes('关闭客厅电视') || html.includes('关闭家里的电视'), f);
    assert.ok(html.includes('smarthome'), f);
  }
});
ok('public face has no internal method name or invented price', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'smart_home.js'), 'utf8');
  assert.ok(!/八维/.test(H.HOME.name + H.HOME.prompt));
  assert.ok(!/price\s*=\s*[0-9]/.test(src));
});

console.log(`\n${n}/${n} OK`);
