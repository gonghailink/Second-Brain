#!/usr/bin/env node
'use strict';
/** market_executor.js — 开发者市场上架审核真执行器（只本地）
 * 判定全复用现成件不另造：提交 checkDevProductListing、
 * 审核 checkListingReview、变更 checkListingChange。
 * 真执行：状态真落本地 JSON 账本（tmp+rename 原子写+fsync），
 * 每次变更留 history；判定被拒/重放时账本一字不动（sha 证明）。
 * 诚实边界：marketOpen 由调用方传入（本地真跑显式开闸演示，
 * 生产市场仍未开通）；未接 gw 总线/生产 DB/驾驶舱 UI，
 * price=null、sellable=0、真数未翻。 */
const fs = require('fs'), crypto = require('crypto');
const D = require('../../code/dev_market_check.js');
const R = require('../../code/listing_review_check.js');
function load(p) { try { return JSON.parse(fs.readFileSync(p, 'utf8')); }
  catch { return { listings: {}, history: [] }; } }
function save(p, l) { const t = p + '.tmp';
  fs.writeFileSync(t, JSON.stringify(l, null, 2));
  const fd = fs.openSync(t, 'r'); fs.fsyncSync(fd); fs.closeSync(fd);
  fs.renameSync(t, p); }
function sha(p) { try { return crypto.createHash('sha256')
  .update(fs.readFileSync(p)).digest('hex'); } catch { return null; } }
/** 提交上架 → pending_review 真落账本；同 listingId 重放幂等。 */
function submit(p, input) {
  const l = load(p);
  if (l.listings[input.listingId]) return { decision: 'already_submitted', ledgerUnchanged: true };
  const v = D.checkDevProductListing(input);
  if (!v.ok) return v;
  l.listings[input.listingId] = { listingId: input.listingId,
    sellerId: input.sellerId, category: input.category, tier: v.tier,
    licenseType: input.licenseType, ownsRights: input.ownsRights === true,
    hasLicense: input.hasLicense === true,
    containsCredentials: !!input.containsCredentials,
    containsPersonalData: !!input.containsPersonalData,
    sellerCountry: input.sellerCountry,
    targetCountries: input.targetCountries.slice(),
    compliance: input.compliance, state: 'pending_review',
    approvedCountries: [], reviewCount: 0, submittedAt: input.at || null };
  l.history.push({ event: 'submitted_pending_review', listingId: input.listingId, at: input.at || null });
  save(p, l);
  return { ...v, decision: 'submitted', state: 'pending_review' };
}
/** 审核真执行：approve/reject/request_changes，状态真改账本。
 *  reviewId 幂等：同 reviewId 重放账本不动。 */
function review(p, input) {
  const l = load(p), item = l.listings[input.listingId];
  if (!item) return { decision: 'stop', ok: false, reason: 'listing_not_found' };
  if (input.reviewId && l.history.some((h) => h.reviewId === input.reviewId)) {
    return { decision: 'already_reviewed', ledgerUnchanged: true };
  }
  const v = R.checkListingReview({ ...input, sellerId: item.sellerId,
    category: item.category, ownsRights: item.ownsRights,
    hasLicense: item.hasLicense, licenseType: item.licenseType,
    containsCredentials: item.containsCredentials,
    containsPersonalData: item.containsPersonalData,
    sellerCountry: item.sellerCountry,
    targetCountries: item.targetCountries, compliance: item.compliance,
    listingState: item.state });
  if (!v.ok) return v;
  item.state = v.listingState; item.reviewCount += 1;
  item.lastReviewerId = input.reviewerId;
  if (v.action === 'approve_listing') item.approvedCountries = v.approvedCountries.slice();
  if (v.action === 'reject_listing') { item.rejectReason = v.rejectReason;
    item.notifySeller = true; item.appealable = true; item.dataRetained = true; }
  if (v.action === 'request_listing_changes') { item.changeItems = v.changeItems.slice();
    item.notifySeller = true; }
  l.history.push({ event: v.action, listingId: input.listingId,
    reviewId: input.reviewId || null, reviewerId: input.reviewerId,
    state: item.state, at: input.at || null });
  save(p, l);
  return { ...v, decision: 'review_executed', state: item.state };
}
/** 退回改后重提：changes_requested → pending_review。 */
function resubmit(p, listingId, at) {
  const l = load(p), item = l.listings[listingId];
  if (!item) return { decision: 'stop', ok: false, reason: 'listing_not_found' };
  if (item.state !== 'changes_requested') {
    return { decision: 'stop', ok: false, reason: 'not_changes_requested', state: item.state };
  }
  item.state = 'pending_review'; item.changeItems = [];
  l.history.push({ event: 'resubmitted_pending_review', listingId, at: at || null });
  save(p, l);
  return { decision: 'resubmitted', state: item.state };
}
/** 已批产品变更：实质变更真回待审（下架待重审），小修保持已批。 */
function change(p, input) {
  const l = load(p), item = l.listings[input.listingId];
  if (!item) return { decision: 'stop', ok: false, reason: 'listing_not_found' };
  const v = R.checkListingChange({ ...input, listingState: item.state });
  if (!v.ok) return v;
  item.state = v.listingState;
  if (v.action === 'send_listing_to_re_review') item.approvedCountries = [];
  l.history.push({ event: v.action, listingId: input.listingId,
    changes: input.changes.slice(), state: item.state, at: input.at || null });
  save(p, l);
  return { ...v, decision: 'change_executed', state: item.state };
}
module.exports = { submit, review, resubmit, change, load, sha };
