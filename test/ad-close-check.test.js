'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { SWITCH_HOME, SWITCH_PATH, CLOSE_PLACEMENT,
  validateAdClosePolicy, locateAdClose, checkAdClose,
  checkAdCloseUndo } = require('../src/lib/ad_close_check.js');
const at = { userId: 'u1', surface: 'dev_market',
  placement: 'dev_market_main_top' };

test('开关家在个人中心，×在市场主界面上方推广旁，非第二家', () => {
  const r = locateAdClose();
  assert.equal(r.switchHome, 'personal_center');
  assert.equal(r.path, SWITCH_PATH);
  assert.match(r.path, /开发者商品广告开关/);
  assert.equal(r.closePlacement, CLOSE_PLACEMENT);
  assert.equal(r.shortcutIsSecondHome, false);
  assert.equal(r.price, null); assert.equal(r.commission, 0.1);
});
test('本人一点×即关开关本身，带撤销提示', () => {
  const r = checkAdClose({ ...at, receiveAds: true });
  assert.equal(r.decision, 'close');
  assert.equal(r.receiveAds, false);
  assert.equal(r.showPromo, false);
  assert.equal(r.closesSwitchItself, true);
  assert.equal(r.undo.available, true);
  assert.equal(r.reopenPath, SWITCH_PATH);
});
test('已关再点幂等', () => {
  const r = checkAdClose({ ...at, receiveAds: false });
  assert.equal(r.decision, 'already_off');
  assert.equal(r.idempotent, true);
});
test('关广告不影响自然/站外分享/自己店铺，不罚卖家', () => {
  const r = checkAdClose({ ...at });
  assert.equal(r.organicUnaffected, true);
  assert.equal(r.externalShareUnaffected, true);
  assert.equal(r.ownShopUnaffected, true);
  assert.equal(r.sellerPenalty, false);
});
test('他人/平台/卖家不能代关', () => {
  for (const actorId of ['u2', 'platform', 'seller1', 'admin']) {
    const r = checkAdClose({ ...at, actorId });
    assert.equal(r.ok, false, actorId);
    assert.equal(r.reason, 'only_owner_can_close_own_ads');
  }
});
test('×只在市场主界面上方，聊天/驾驶舱/个人中心点关拒绝', () => {
  for (const surface of ['chat', 'cockpit', 'personal_center', 'shop']) {
    const r = checkAdClose({ ...at, surface });
    assert.equal(r.ok, false, surface);
  }
  assert.equal(checkAdClose({ ...at, placement: 'feed' }).ok, false);
});
test('receiveAds 非布尔拒绝', () => {
  assert.equal(checkAdClose({ ...at, receiveAds: 'off' }).ok, false);
});
test('政策：只藏一条/藏按钮/要找设置/确认墙/无撤销全拒', () => {
  for (const p of [{ closeOnlyThisAd: true }, { hideCloseButton: true },
    { closeRequiresFindingSettings: true },
    { confirmDialogRequired: true }, { noUndoForAccidentalTap: true }]) {
    assert.equal(validateAdClosePolicy(p).ok, false, JSON.stringify(p));
  }
});
test('政策：罚卖家/影响自然分享店铺/自动重开/进主聊天全拒', () => {
  for (const p of [{ sellerPenaltyOnClose: true },
    { closeAffectsOrganic: true }, { closeBlocksExternalShare: true },
    { closeAffectsOwnShop: true }, { autoReopenLater: true },
    { reopenOnLogin: true }, { adsInMainChat: true }]) {
    assert.equal(validateAdClosePolicy(p).ok, false, JSON.stringify(p));
  }
});
test('政策：开关家写回市场拒绝，价格/分成非null拒绝', () => {
  assert.equal(validateAdClosePolicy(
    { switchHome: 'dev_market' }).ok, false);
  assert.equal(validateAdClosePolicy({ price: 1 }).ok, false);
  assert.equal(validateAdClosePolicy({ commission: 0.1 }).ok, true);
  assert.equal(validateAdClosePolicy({ commission: null }).ok, false);
  assert.equal(validateAdClosePolicy(
    { switchHome: SWITCH_HOME, price: null }).ok, true);
});
test('撤销窗内本人可撤回开', () => {
  const r = checkAdCloseUndo({ userId: 'u1', elapsedSeconds: 3,
    undoWindowSeconds: 10 });
  assert.equal(r.decision, 'undo');
  assert.equal(r.receiveAds, true);
});
test('撤销窗外回个人中心，不自动重开', () => {
  const r = checkAdCloseUndo({ userId: 'u1', elapsedSeconds: 99,
    undoWindowSeconds: 10 });
  assert.equal(r.decision, 'go_personal_center');
  assert.equal(r.redirectTo, 'personal_center');
});
test('撤销窗宿主配置缺失/他人代撤拒绝', () => {
  assert.equal(checkAdCloseUndo({ userId: 'u1' }).ok, false);
  assert.equal(checkAdCloseUndo({ userId: 'u1', actorId: 'u2',
    elapsedSeconds: 1, undoWindowSeconds: 10 }).ok, false);
});
test('凭证/支付字段拒绝不回显', () => {
  const r = checkAdClose({ ...at, apiKey: 'sk-secret-value' });
  assert.equal(r.ok, false);
  assert.equal(JSON.stringify(r).includes('sk-secret-value'), false);
  assert.equal(checkAdClose({ ...at, amount: 5 }).ok, false);
});
