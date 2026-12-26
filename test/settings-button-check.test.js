'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../src/lib/settings_button_check.js');

test('注册表自检：无孤儿无重复、每按钮有设置、不超上限', () => {
  const r = S.checkRegistry();
  assert.equal(r.ok, true, r.errors.join(','));
  assert.equal(r.buttonCount, 10);
  assert.ok(r.settingCount >= 30);
  for (const b of S.BUTTONS) assert.ok(r.counts[b.id] >= 1, b.id);
  for (const b of S.BUTTONS) {
    assert.ok(r.counts[b.id] <= S.MAX_SETTINGS_PER_BUTTON, b.id);
  }
});
test('每种设置只有一个家：称呼/Key进大脑，背景进设置显示', () => {
  assert.equal(S.hostForSetting('address').host, 'brain');
  assert.equal(S.hostForSetting('byo_api_key').host, 'brain');
  assert.equal(S.hostForSetting('background_image').host, 'display_settings');
  assert.equal(S.hostForSetting('chart_type').host, 'data_tools');
  assert.equal(S.hostForSetting('voice_language').host, 'voice');
  assert.equal(S.hostForSetting('smart_home_confirm').host, 'connected');
  assert.match(S.hostForSetting('background_image').path, /设置显示 › 背景图片/);
});
test('商店与市场设置分开：套餐进商店，店铺广告进市场', () => {
  assert.equal(S.hostForSetting('membership_package').host, 'shop');
  assert.equal(S.hostForSetting('market_shop').host, 'market');
  assert.equal(S.hostForSetting('market_ad').host, 'market');
});
test('错放拒绝并指回正确按钮，未知设置/按钮拒绝', () => {
  const bad = S.validatePlacement('address', 'display_settings');
  assert.equal(bad.ok, false); assert.equal(bad.correctHost, 'brain');
  assert.equal(S.validatePlacement('address', 'brain').ok, true);
  assert.equal(S.validatePlacement('nope', 'brain').ok, false);
  assert.equal(S.hostForSetting('nope').ok, false);
  assert.equal(S.settingsForButton('nope').ok, false);
});
test('按钮内设置清单：设置显示只露自己的，不堆全部', () => {
  const r = S.settingsForButton('display_settings');
  assert.equal(r.ok, true);
  assert.ok(r.settings.some(s => s.id === 'display_template'));
  assert.ok(!r.settings.some(s => s.id === 'address'));
  assert.ok(r.count < S.SETTINGS.length);
});
test('政策：不堆设置页、默认折叠、一次一个、基础不卡档', () => {
  assert.equal(S.validateSettingsButtonPolicy({}).ok, true);
  assert.ok(S.validateSettingsButtonPolicy({ standaloneSettingsPage: true })
    .errors.includes('no_settings_dump_page'));
  assert.ok(S.validateSettingsButtonPolicy({ duplicateSettingEntries: true })
    .errors.includes('one_setting_one_home'));
  assert.ok(S.validateSettingsButtonPolicy({ defaultExpandAll: true })
    .errors.includes('default_collapsed'));
  assert.ok(S.validateSettingsButtonPolicy({ expandMultipleAtOnce: true })
    .errors.includes('one_button_at_a_time'));
  assert.ok(S.validateSettingsButtonPolicy({ gateBasicSettingsByTier: true })
    .errors.includes('basic_settings_never_gated'));
  assert.ok(S.validateSettingsButtonPolicy({ unlockTarget: 'market' })
    .errors.includes('shop_not_market'));
  assert.ok(S.validateSettingsButtonPolicy({ showKeyValueInSettings: true })
    .errors.includes('key_value_never_shown'));
  assert.ok(S.validateSettingsButtonPolicy({ price: 1 }).errors.includes('price_null'));
});
test('展开判定：展开一个折叠其余，再点同一按钮折叠', () => {
  const r = S.expandDecision({ buttonId: 'brain', currentlyExpanded: 'voice' });
  assert.equal(r.decision, 'expand'); assert.equal(r.collapseOthers, true);
  assert.ok(r.settings.some(s => s.id === 'address'));
  const c = S.expandDecision({ buttonId: 'brain', currentlyExpanded: 'brain' });
  assert.equal(c.decision, 'collapse'); assert.equal(c.expanded, null);
});
test('矩阵设置：总开关关含管理员灰锁，开了普通档仍灰锁去商店', () => {
  const off = S.expandDecision({ buttonId: 'matrix_social',
    tierId: 'advanced', isAdmin: true });
  assert.equal(off.decision, 'locked'); assert.equal(off.greyLocked, true);
  assert.equal(off.reason, 'matrix_switch_off');
  assert.equal(off.nextStep, 'shop_membership_packages');
  assert.ok(off.settings.length >= 1);
  const low = S.expandDecision({ buttonId: 'matrix_social',
    tierId: 'entry', matrixSwitchOpen: true });
  assert.equal(low.decision, 'locked'); assert.equal(low.minTier, 'medium');
  const ok = S.expandDecision({ buttonId: 'matrix_social',
    tierId: 'medium', matrixSwitchOpen: true });
  assert.equal(ok.decision, 'expand'); assert.equal(ok.greyLocked, false);
});
test('基础设置任何档可展开：普通档开大脑/设置显示不锁', () => {
  for (const buttonId of ['brain', 'display_settings', 'voice', 'shop']) {
    const r = S.expandDecision({ buttonId, tierId: 'free' });
    assert.equal(r.decision, 'expand', buttonId);
    assert.equal(r.price, null); assert.equal(r.charge, 0);
  }
});
test('找设置：按名字告诉用户点哪个按钮', () => {
  const r = S.findSetting('背景');
  assert.equal(r.ok, true);
  assert.equal(r.hits[0].host, 'display_settings');
  assert.equal(S.findSetting('称呼').hits[0].host, 'brain');
  assert.equal(S.findSetting('不存在的东西').ok, false);
  assert.equal(S.findSetting('').ok, false);
});
test('坏注册表抓得出：孤儿/重复/按钮无设置/超载', () => {
  const orphan = S.checkRegistry(
    [...S.SETTINGS, { id: 'x', label: 'x', host: 'nowhere' }]);
  assert.ok(orphan.errors.includes('orphan_setting:x'));
  const dup = S.checkRegistry([...S.SETTINGS, S.SETTINGS[0]]);
  assert.ok(dup.errors.some(e => e.startsWith('duplicate_setting')));
  const empty = S.checkRegistry(S.SETTINGS.filter(s => s.host !== 'voice'));
  assert.ok(empty.errors.includes('button_without_settings:voice'));
  const many = Array.from({ length: 9 }, (_, i) =>
    ({ id: `m${i}`, label: `m${i}`, host: 'brain' }));
  const over = S.checkRegistry([...S.SETTINGS, ...many]);
  assert.ok(over.errors.includes('button_overloaded:brain'));
});
test('未知档位抛错，不收费 price 恒 null', () => {
  assert.throws(() => S.expandDecision({ buttonId: 'brain', tierId: 'nope' }));
  for (const r of [S.checkRegistry(), S.hostForSetting('address'),
    S.expandDecision({ buttonId: 'shop' })]) {
    assert.equal(r.charge, 0); assert.equal(r.price, null);
  }
});
