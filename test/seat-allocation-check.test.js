'use strict';
const assert = require('node:assert');
const { seatTable, validateSeatPolicy, allocateSeat, reclaimSeat } =
  require('../src/lib/seat_allocation_check.js');
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };
const alloc = (over = {}) => allocateSeat({ ownerId: 'owner',
  memberId: 'member', actorId: 'owner', ownerTier: 'medium',
  memberAccepted: true, seatMemberIds: [], ...over });
const reclaim = (over = {}) => reclaimSeat({ ownerId: 'owner',
  memberId: 'member', actorId: 'owner', ownerTier: 'medium',
  reason: 'owner_remove', seatMemberIds: ['member'], ...over });

t('policy clean', () => assert.strictEqual(validateSeatPolicy({}).ok, true));
t('policy rejects credential/data/settlement share, reshare, bypass, delete, silent, downgrade, market, finalized', () => {
  const r = validateSeatPolicy({ shareOwnerCredentials: true,
    shareOwnerPrivateData: true, shareOwnerShopSettlement: true,
    seatCanReshare: true, seatBypassesReservedOff: true,
    deleteMemberDataOnReclaim: true, silentRemoveSeat: true,
    downgradeMemberOwnTier: true, seatsAtMarket: true,
    seatCountsFinalized: true });
  assert.strictEqual(r.errors.length, 10); });
t('seat table draft defaults and monotonic config', () => {
  assert.deepStrictEqual(seatTable(), { free: 0, entry: 0, medium: 2, advanced: 5 });
  assert.strictEqual(seatTable({ entry: 1, medium: 3 }).medium, 3);
  assert.strictEqual(seatTable({ medium: 9, advanced: 5 }), null);
  assert.strictEqual(seatTable({ medium: 1.5 }), null);
  assert.strictEqual(seatTable({ vip: 3 }), null); });
t('allocate opens switches auto, draft marked, no sharing', () => {
  const r = alloc();
  assert.strictEqual(r.decision, 'allocate_seat');
  assert.strictEqual(r.effectiveTier, 'medium');
  assert.strictEqual(r.manualSteps, 0);
  assert.strictEqual(r.seatCountsStatus, 'draft');
  assert.strictEqual(r.sharesOwnerCredentials, false);
  assert.strictEqual(r.sharesOwnerPrivateData, false);
  assert.strictEqual(r.seatResharable, false);
  assert.strictEqual(r.charge, 0); assert.strictEqual(r.price, null);
  assert.strictEqual(r.sellable, 0); });
t('matrix reserved stays off for seat member', () => {
  const r = alloc({ ownerTier: 'advanced' });
  assert.ok(r.reservedStillOff.length >= 1); });
t('member own higher tier never downgraded by seat', () => {
  const r = alloc({ memberOwnTier: 'advanced' });
  assert.strictEqual(r.effectiveTier, 'advanced');
  assert.deepStrictEqual(r.opened, []); });
t('owner only allocates, member accepts personally, owner not a seat', () => {
  assert.strictEqual(alloc({ actorId: 'member' }).reason,
    'owner_allocates_own_seats_only');
  assert.strictEqual(alloc({ memberAccepted: false }).reason,
    'member_accepts_personally');
  assert.strictEqual(alloc({ memberId: 'owner' }).reason, 'owner_is_not_a_seat'); });
t('seat limit reached goes to shop never market', () => {
  const r = alloc({ seatMemberIds: ['a', 'b'] });
  assert.strictEqual(r.decision, 'seat_limit_reached');
  assert.strictEqual(r.goTo, 'shop'); assert.strictEqual(r.seatLimit, 2); });
t('free/entry draft zero seats', () => {
  assert.strictEqual(alloc({ ownerTier: 'free' }).decision, 'seat_limit_reached');
  assert.strictEqual(alloc({ ownerTier: 'entry' }).decision, 'seat_limit_reached'); });
t('duplicate seat idempotent', () => {
  const r = alloc({ seatMemberIds: ['member'] });
  assert.strictEqual(r.decision, 'duplicate_seat_idempotent');
  assert.strictEqual(r.seatsUsed, 1); });
t('bad member list rejected', () => {
  assert.strictEqual(alloc({ seatMemberIds: ['a', 'a'] }).reason,
    'bad_seat_member_list');
  assert.strictEqual(alloc({ seatMemberIds: ['owner'] }).reason,
    'bad_seat_member_list'); });
t('credential field rejected not echoed', () => {
  const r = alloc({ nested: { apiKey: 'x' } });
  assert.strictEqual(r.reason, 'credential_field_rejected');
  assert.strictEqual(r.field, 'apiKey'); });
t('reclaim by owner closes switches keeps data notice', () => {
  const r = reclaim();
  assert.strictEqual(r.decision, 'reclaim_seat');
  assert.strictEqual(r.effectiveTier, 'free');
  assert.strictEqual(r.dataRetained, true);
  assert.strictEqual(r.deleteContent, false);
  assert.strictEqual(r.noticeRequired, true);
  assert.strictEqual(r.manualSteps, 0);
  assert.strictEqual(r.repurchaseGoTo, 'shop'); });
t('member leaves personally, others cannot remove', () => {
  assert.strictEqual(reclaim({ reason: 'member_leave', actorId: 'member' })
    .decision, 'reclaim_seat');
  assert.strictEqual(reclaim({ actorId: 'stranger' }).reason,
    'owner_removes_own_seats_only');
  assert.strictEqual(reclaim({ reason: 'member_leave', actorId: 'owner' })
    .reason, 'member_leaves_personally'); });
t('owner expired reclaims, member own tier kept', () => {
  const r = reclaim({ reason: 'owner_expired', ownerTier: 'free',
    memberOwnTier: 'entry' });
  assert.strictEqual(r.decision, 'reclaim_seat');
  assert.strictEqual(r.effectiveTier, 'entry'); });
t('downgrade within new limit keeps seat', () => {
  const r = reclaim({ reason: 'owner_downgraded', ownerTier: 'advanced',
    seatMemberIds: ['member', 'a'] });
  assert.strictEqual(r.decision, 'seat_kept_within_new_limit'); });
t('downgrade over new limit reclaims', () => {
  const r = reclaim({ reason: 'owner_downgraded', ownerTier: 'entry' });
  assert.strictEqual(r.decision, 'reclaim_seat'); });
t('reclaim not seated noop, unknown reason/tier stop', () => {
  assert.strictEqual(reclaim({ seatMemberIds: [] }).decision,
    'reclaim_noop_not_seated');
  assert.strictEqual(reclaim({ reason: 'punish' }).reason,
    'unknown_reclaim_reason');
  assert.strictEqual(alloc({ ownerTier: 'vip' }).reason, 'unknown_tier'); });

console.log(`seat_allocation_check: ${n} tests passed`);
