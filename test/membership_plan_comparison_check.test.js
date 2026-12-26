'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { checkMembershipPlanComparison,
  validateComparisonPolicy, derivedRows } =
  require('../scripts/membership_plan_comparison_check.js');

const ALL = ['free', 'entry', 'medium', 'advanced'];
function base(extra = {}) {
  return { userId: 'u1', currentTier: 'free',
    displayedTiers: [...ALL], ...extra };
}

test('四档全展示无价格（未开通售卖）合法', () => {
  const r = checkMembershipPlanComparison(base());
  assert.equal(r.ok, true);
  assert.equal(r.decision, 'comparison_shown');
  assert.equal(r.pricesShown, false);
  assert.equal(r.rows.length, 4);
  assert.equal(r.rows[0].direction, 'current');
  assert.equal(r.rows[3].direction, 'upgrade');
  assert.equal(r.charge, 0);
  assert.equal(r.price, null);
  assert.equal(r.sellable, 0);
});

test('藏免费档/乱序展示即停', () => {
  for (const shown of [['entry', 'medium', 'advanced'],
      ['advanced', 'medium', 'entry', 'free'],
      ['free', 'advanced']]) {
    const r = checkMembershipPlanComparison(
      base({ displayedTiers: shown }));
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'all_four_tiers_shown_in_order');
  }
});

test('策略层藏档/预选最高/假折扣/矩阵卖点全拒', () => {
  for (const p of [{ hideFreeTier: true },
      { hideCheaperTier: true },
      { preselectHighestTier: true },
      { preselectAnyPaidTier: true },
      { fakeDiscount: true },
      { claimMatrixSocialIncluded: true },
      { hideAutoRenewTerms: true }]) {
    assert.equal(validateComparisonPolicy(p).ok, false);
    assert.equal(checkMembershipPlanComparison(
      base({ policy: p })).ok, false);
  }
});

test('声明行与派生对不上即停（容量/图表/方向/矩阵）', () => {
  const rows = derivedRows('entry');
  assert.equal(checkMembershipPlanComparison(base({
    currentTier: 'entry', declaredRows: rows })).ok, true);
  const tampered = rows.map((r) => ({ ...r }));
  tampered[0].storage = '1M';
  assert.equal(checkMembershipPlanComparison(base({
    currentTier: 'entry',
    declaredRows: tampered })).ok, false);
  const wrongDir = rows.map((r) => ({ ...r }));
  wrongDir[0].direction = 'upgrade';
  assert.equal(checkMembershipPlanComparison(base({
    currentTier: 'entry',
    declaredRows: wrongDir })).ok, false);
  const matrix = rows.map((r) => ({ ...r }));
  matrix[3].matrixSocialIncluded = true;
  assert.equal(checkMembershipPlanComparison(base({
    currentTier: 'entry',
    declaredRows: matrix })).ok, false);
});

test('中级用户方向派生：低档降级高档升级', () => {
  const r = checkMembershipPlanComparison(
    base({ currentTier: 'medium' }));
  assert.deepEqual(r.rows.map((x) => x.direction),
    ['downgrade', 'downgrade', 'current', 'upgrade']);
  assert.equal(r.rows[3].deepData, true);
  assert.equal(r.rows[2].deepData, false);
});

test('付费价全展示带币种暂定标记合法且最便宜派生', () => {
  const r = checkMembershipPlanComparison(base({
    displayedPrices: { free: 0, entry: 1500, medium: 3500,
      advanced: 7000 },
    currency: 'USD', pricesProvisional: true,
    declaredCheapestPaidTier: 'entry' }));
  assert.equal(r.ok, true);
  assert.equal(r.pricesShown, true);
  assert.equal(r.cheapestPaidTier, 'entry');
  assert.equal(r.pricesProvisional, true);
});

test('只展示贵档藏便宜档即停', () => {
  const r = checkMembershipPlanComparison(base({
    displayedPrices: { advanced: 7000 },
    currency: 'USD', pricesProvisional: true }));
  assert.equal(r.ok, false);
  assert.equal(r.reason, 'paid_prices_shown_all_or_none');
});

test('免费档标价/无币种/无暂定标记/非正价即停', () => {
  const prices = { entry: 1500, medium: 3500, advanced: 7000 };
  assert.equal(checkMembershipPlanComparison(base({
    displayedPrices: { free: 100, ...prices },
    currency: 'USD', pricesProvisional: true })).ok, false);
  assert.equal(checkMembershipPlanComparison(base({
    displayedPrices: prices,
    pricesProvisional: true })).ok, false);
  assert.equal(checkMembershipPlanComparison(base({
    displayedPrices: prices, currency: 'USD' })).ok, false);
  assert.equal(checkMembershipPlanComparison(base({
    displayedPrices: { ...prices, entry: 0 },
    currency: 'USD', pricesProvisional: true })).ok, false);
});

test('假划线价（不高于现价）即停，真划线合法', () => {
  const prices = { entry: 1500, medium: 3500, advanced: 7000 };
  assert.equal(checkMembershipPlanComparison(base({
    displayedPrices: prices, currency: 'USD',
    pricesProvisional: true,
    strikethroughPrices: { entry: 1500 } })).ok, false);
  assert.equal(checkMembershipPlanComparison(base({
    displayedPrices: prices, currency: 'USD',
    pricesProvisional: true,
    strikethroughPrices: { entry: 2000 } })).ok, true);
});

test('声明最便宜档与派生对不上即停', () => {
  const r = checkMembershipPlanComparison(base({
    displayedPrices: { entry: 1500, medium: 3500,
      advanced: 7000 },
    currency: 'USD', pricesProvisional: true,
    declaredCheapestPaidTier: 'advanced' }));
  assert.equal(r.ok, false);
  assert.equal(r.derivedCheapestPaidTier, 'entry');
});

test('管理员超集同路看对比不需购买', () => {
  const r = checkMembershipPlanComparison(
    base({ isAdmin: true }));
  assert.equal(r.ok, true);
  assert.equal(r.decision,
    'admin_superset_no_purchase_needed');
  assert.equal(r.purchaseRequired, false);
});

test('去市场/未知档/凭证字段即停且不回显', () => {
  assert.equal(checkMembershipPlanComparison(
    base({ venue: 'market' })).ok, false);
  assert.equal(checkMembershipPlanComparison(
    base({ currentTier: 'vip' })).ok, false);
  const r = checkMembershipPlanComparison(
    base({ nested: { token: 'x' } }));
  assert.equal(r.ok, false);
  assert.equal(r.field, 'token');
  assert.equal(JSON.stringify(r).includes('"x"'), false);
});
