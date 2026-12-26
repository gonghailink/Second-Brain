'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { validatePasswordResetPolicy, checkPasswordReset } =
  require('../scripts/membership_password_reset_check.js');
const HASH = 'a'.repeat(64);
const redeem = (extra = {}) => checkPasswordReset({
  phase: 'redeem', tokenHash: HASH, hashedOnly: true,
  issuedMinutesAgo: 10, newPasswordPolicyOk: true, ...extra });

test('申请：账号在不在对外回话恒同', () => {
  const yes = checkPasswordReset({ phase: 'request',
    accountExists: true, requestsInWindow: 0 });
  const no = checkPasswordReset({ phase: 'request',
    accountExists: false, requestsInWindow: 0 });
  assert.equal(yes.outwardReply, no.outwardReply);
  assert.equal(yes.sendResetLink, true);
  assert.equal(no.sendResetLink, false);
  assert.equal(yes.requestsRemaining, 5);
});
test('限流：对外回话不变、不发信', () => {
  const r = checkPasswordReset({ phase: 'request',
    accountExists: true, requestsInWindow: 5 });
  assert.equal(r.decision,
    'request_rate_limited_generic_reply');
  assert.equal(r.outwardReply,
    'if_account_exists_reset_link_sent');
  assert.equal(r.sendResetLink, false);
  assert.equal(r.requestsRemaining, 0);
});
test('剩余次数声明对不上即停回派生', () => {
  const r = checkPasswordReset({ phase: 'request',
    requestsInWindow: 2, declaredRemaining: 9 });
  assert.equal(r.ok, false);
  assert.equal(r.derived, 3);
});
test('策略：付费墙/管理员代重置/枚举/明文/复用全拒', () => {
  for (const p of [{ paywallForPasswordReset: true },
    { adminResetsOthers: true }, { adminSeesToken: true },
    { revealAccountExists: true }, { plaintextToken: true },
    { tokenReusable: true }, { keepOldSessions: true },
    { bypassTwoFactor: true }])
    assert.equal(validatePasswordResetPolicy(p).ok, false);
});
test('草案默认与宿主配置边界', () => {
  const d = validatePasswordResetPolicy({});
  assert.equal(d.tokenExpiryMinutes, 60);
  assert.equal(d.expiryIsDraft, true);
  assert.equal(d.maxRequestsPerHour, 5);
  assert.equal(validatePasswordResetPolicy(
    { tokenExpiryMinutes: 4 }).ok, false);
  assert.equal(validatePasswordResetPolicy(
    { tokenExpiryMinutes: 1440 }).ok, true);
  assert.equal(validatePasswordResetPolicy(
    { maxRequestsPerHour: 21 }).ok, false);
});
test('重设成功：撤销其他会话+通知本人', () => {
  const r = redeem();
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'reset_allowed_revoke_sessions');
  assert.equal(r.revokeOtherSessions, true);
  assert.equal(r.notifyOwner, true);
  assert.equal(r.stepUpRequired, false);
});
test('双因素已登记：重置后仍步进验证', () => {
  assert.equal(redeem({ twoFactorEnrolled: true })
    .stepUpRequired, true);
});
test('令牌过期/已用/非哈希全拒', () => {
  assert.equal(redeem({ issuedMinutesAgo: 61 }).ok, false);
  assert.equal(redeem({ issuedMinutesAgo: 60 }).ok, true);
  assert.equal(redeem({ alreadyUsed: true }).ok, false);
  assert.equal(redeem({ tokenHash: 'xyz' }).ok, false);
  assert.equal(redeem({ hashedOnly: false }).ok, false);
});
test('新密码不合规不许重设', () => {
  assert.equal(redeem({ newPasswordPolicyOk: false }).ok,
    false);
});
test('入口永不去市场', () => {
  assert.equal(checkPasswordReset({ phase: 'request',
    requestsInWindow: 0, venue: 'dev_market' }).ok, false);
  assert.equal(checkPasswordReset({ phase: 'request',
    requestsInWindow: 0, venue: 'login' }).ok, true);
});
test('明文密码/令牌字段递归拒绝只报字段名', () => {
  const r = checkPasswordReset({ phase: 'redeem',
    nested: { newPassword: 'x' } });
  assert.equal(r.ok, false);
  assert.equal(r.field, 'newPassword');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
test('诚实边界：未真发信未真重置、price null', () => {
  const r = redeem();
  assert.equal(r.passwordResetDelivered, false);
  assert.equal(r.price, null);
  assert.equal(r.sellable, 0);
  assert.equal(r.matrixSocial, 'OFF_RESERVED');
  assert.equal(r.charge, 0);
});
