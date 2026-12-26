'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const m = require('../src/lib/market_logic.js');

test('市场三区与 shop_logic 边界对平：购物/开店/广告，不卖会员', () => {
  assert.deepEqual(m.ZONES.map((z) => z.id), [...m.MARKET.zones]);
  assert.deepEqual(m.ZONES.map((z) => z.label), ['购物', '开店', '广告']);
  assert.ok(!m.MARKET.sells.includes('membership_tier'));
  assert.equal(m.venueFor('buy_virtual_goods'), 'market');
  assert.equal(m.venueFor('buy_membership'), 'shop');
});

test('默认未开通：三区全 coming_soon 不可操作，分成默认10%明示', () => {
  const cards = m.marketCatalog();
  assert.equal(cards.length, 3);
  assert.ok(cards.every((c) => c.state === 'coming_soon' && !c.actionable
    && c.disabledReason === 'market_not_open' && c.commission === 0.1));
  assert.equal(m.COMMISSION, 0.1);
  assert.equal(m.DEFAULT_COMMISSION_RATE, 0.1);
  assert.ok(cards.every((c) => c.developerShare === 0.9
    && c.commissionOnSaleOnly && c.noSaleNoCharge
    && c.commissionSettingHome === 'shop_settings'
    && c.commissionDisclosed
    && c.commissionDisplay === '卖出抽成10%，开发者90%，没卖不收'));
  const custom = m.marketCatalog({ commissionRate: 0.2 });
  assert.ok(custom.every((c) => c.commission === 0.2
    && c.developerShare === 0.8
    && c.commissionDisplay === '卖出抽成20%，开发者80%，没卖不收'));
  assert.equal(m.commissionTerms(1.5), null);
  assert.equal(m.commissionTerms(-0.1), null);
  const open = m.marketCatalog({ marketOpen: true });
  assert.ok(open.every((c) => c.state === 'open' && c.actionable && c.disabledReason === null));
});

test('意图 fail-closed：未开通/买会员走错门/带支付字段/未知动作全拒', () => {
  assert.equal(m.validateMarketIntent({
    action: 'buy_virtual_goods', buyerId: 'u1', sellerId: 'u2', itemId: 'i1',
  }).reason, 'market_not_open');
  assert.deepEqual(
    m.validateMarketIntent({ action: 'buy_membership', marketOpen: true }),
    { ok: false, reason: 'wrong_venue', venue: 'shop' },
  );
  assert.equal(m.validateMarketIntent({
    action: 'buy_virtual_goods', marketOpen: true,
    buyerId: 'u1', sellerId: 'u2', itemId: 'i1', amount: 10,
  }).reason, 'payment_fields_not_accepted');
  assert.equal(m.validateMarketIntent({ action: 'whatever', marketOpen: true }).reason,
    'unknown_action');
});

test('开通后三类意图只校验不执行：购物/开店/广告', () => {
  const buy = m.validateMarketIntent({
    action: 'buy_virtual_goods', marketOpen: true,
    buyerId: 'u1', sellerId: 'u2', itemId: 'i1',
  });
  assert.equal(buy.ok, true);
  assert.equal(buy.intent.venue, 'market');
  assert.equal(buy.intent.zone, 'shopping');
  assert.equal(buy.intent.status, 'intent_only_not_executed');
  assert.equal(m.validateMarketIntent({
    action: 'buy_virtual_goods', marketOpen: true,
    buyerId: 'u1', sellerId: 'u1', itemId: 'i1',
  }).reason, 'self_purchase_not_allowed');

  const shop = m.validateMarketIntent({
    action: 'open_shop', marketOpen: true, ownerId: 'u1', shopName: '  星尘  小店 ',
  });
  assert.equal(shop.ok, true);
  assert.equal(shop.intent.shopName, '星尘 小店');
  assert.equal(shop.intent.zone, 'open_shop');

  const ad = m.validateMarketIntent({
    action: 'place_ad', marketOpen: true, ownerId: 'u1', shopId: 's1', headline: '新品上架',
  });
  assert.equal(ad.ok, true);
  assert.equal(ad.intent.zone, 'advertising');
  assert.equal(m.validateMarketIntent({
    action: 'place_ad', marketOpen: true, ownerId: 'u1', headline: 'x',
  }).reason, 'owner_shop_required');
});

test('店名防冒充：保留名/太短/太长/空全拒', () => {
  assert.equal(m.validateShopfrontName('Nexus Prime').reason, 'shop_name_reserved');
  assert.equal(m.validateShopfrontName('官方').reason, 'shop_name_reserved');
  assert.equal(m.validateShopfrontName('店').reason, 'shop_name_too_short');
  assert.equal(m.validateShopfrontName('店'.repeat(31)).reason, 'shop_name_too_long');
  assert.equal(m.validateShopfrontName('  ').reason, 'shop_name_required');
  assert.deepEqual(m.validateShopfrontName(' 星尘小店 '), { ok: true, name: '星尘小店' });
});

test('商品草稿：只到草稿不上架，带价拒绝、类目须在表内', () => {
  const v = m.validateListingDraft({ title: '星尘挂件', categoryId: 'virtual_item' });
  assert.equal(v.ok, true);
  assert.equal(v.draft.status, 'draft');
  assert.equal(v.draft.listed, false);
  assert.equal(v.draft.price, null);
  assert.equal(m.validateListingDraft({
    title: 'x', categoryId: 'virtual_item', price: 10,
  }).reason, 'price_not_set_in_logic');
  assert.equal(m.validateListingDraft({ title: 'x', categoryId: 'membership' }).reason,
    'unknown_category');
  assert.equal(m.validateListingDraft({ title: '', categoryId: 'other' }).reason,
    'title_required');
});

test('广告草稿：标题长度与时长校验，上限由宿主配置', () => {
  assert.equal(m.validateAdDraft({ headline: '新品上架', durationDays: 7 }).ok, true);
  assert.equal(m.validateAdDraft({ headline: '广'.repeat(61) }).reason, 'headline_too_long');
  assert.equal(m.validateAdDraft({ headline: 'x', durationDays: 0 }).reason,
    'invalid_duration_days');
  assert.equal(m.validateAdDraft({
    headline: 'x', durationDays: 31, maxDurationDays: 30,
  }).reason, 'duration_exceeds_limit');
});

test('购物过滤：只露已上架、按区/关键词、新到旧、不改输入', () => {
  const rows = [
    { id: 'a', title: '星尘挂件', categoryId: 'virtual_item', zone: 'shopping', status: 'listed', createdAt: '2026-12-20' },
    { id: 'b', title: '星尘服务', categoryId: 'digital_service', zone: 'shopping', status: 'draft', createdAt: '2026-12-23' },
    { id: 'c', title: '月光挂件', categoryId: 'virtual_item', zone: 'shopping', status: 'listed', createdAt: '2026-12-22' },
    { id: 'd', title: '星尘广告位', categoryId: 'other', zone: 'advertising', status: 'listed', createdAt: '2026-12-24' },
  ];
  const snapshot = JSON.stringify(rows);
  assert.deepEqual(m.filterListings(rows, { zone: 'shopping' }).map((x) => x.id), ['c', 'a']);
  assert.deepEqual(m.filterListings(rows, { query: '星尘' }).map((x) => x.id), ['d', 'a']);
  assert.deepEqual(m.filterListings(rows, { limit: 1 }).map((x) => x.id), ['d']);
  assert.equal(JSON.stringify(rows), snapshot);
  assert.throws(() => m.filterListings(rows, { zone: 'shop' }), RangeError);
  assert.throws(() => m.filterListings('nope'), TypeError);
});

test('市场自身设置：默认三区序，坏顺序/坏开关拒绝', () => {
  const d = m.defaultMarketSettings();
  assert.deepEqual([...d.zoneOrder], ['shopping', 'open_shop', 'advertising']);
  assert.equal(d.showComingSoon, true);
  const v = m.validateMarketSettings({
    zoneOrder: ['advertising', 'shopping', 'open_shop'], notifications: true,
  });
  assert.equal(v.ok, true);
  assert.deepEqual([...v.settings.zoneOrder], ['advertising', 'shopping', 'open_shop']);
  assert.equal(m.validateMarketSettings({ zoneOrder: ['shopping', 'shopping', 'open_shop'] }).reason,
    'zone_order_must_be_permutation');
  assert.equal(m.validateMarketSettings({ notifications: 'yes' }).reason,
    'settings_flags_must_be_boolean');
});

test('公共面无内部方法名', () => {
  const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'lib', 'market_logic.js'), 'utf8');
  assert.ok(!src.includes('八维'), 'public code must not expose internal method name');
});
