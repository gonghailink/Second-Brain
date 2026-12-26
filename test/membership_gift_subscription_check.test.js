'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');

const{validateGiftSubscriptionPolicy,checkGiftSubscription}=require('../scripts/membership_gift_subscription_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return{userId:'u1',tier:'entry',now:D(0),giftTier:'medium',receiverId:'u2',months:3,paymentConfirmed:true,orderId:'order-1234',receiverConsent:true};}
test('ready derived expiry no auto renew',()=>{const r=checkGiftSubscription(base());assert.equal(r.decision,'gift_subscription_ready_logic_only');assert.equal(r.derived.months,3);assert.equal(r.derived.expiresAt,D(90));assert.equal(r.derived.autoRenew,false);assert.equal(r.price,null);assert.equal(r.sellable,0);assert.equal(r.giftSubscriptionDelivered,false);assert.equal(r.flipsTrueNumber,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('self gift stops',()=>{const i=base();i.receiverId='u1';assert.equal(checkGiftSubscription(i).reason,'gift_subscription_no_self_gift');});
test('free gift tier stops',()=>{const i=base();i.giftTier='free';assert.equal(checkGiftSubscription(i).reason,'gift_tier_must_be_paid');});
test('months over cap stops',()=>{const i=base();i.months=13;assert.equal(checkGiftSubscription(i).reason,'months_out_of_range');});
test('unpaid stops',()=>{const i=base();i.paymentConfirmed=false;assert.equal(checkGiftSubscription(i).reason,'payment_confirmation_required');});
test('no consent stops',()=>{const i=base();i.receiverConsent=false;assert.equal(checkGiftSubscription(i).reason,'receiver_consent_required');});
test('custom max months',()=>{const i=base();i.months=18;i.policy={maxMonths:24};assert.equal(checkGiftSubscription(i).ok,true);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkGiftSubscription(i).reason,'platform_reserved_escalate');});
test('policy bans self and unpaid',()=>{assert.equal(validateGiftSubscriptionPolicy({selfGiftAllowed:true}).ok,false);assert.equal(validateGiftSubscriptionPolicy({unpaidGiftAllowed:true}).ok,false);assert.equal(validateGiftSubscriptionPolicy({maxMonths:99}).ok,false);assert.equal(validateGiftSubscriptionPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkGiftSubscription(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('missing receiver stops',()=>{const i=base();delete i.receiverId;assert.equal(checkGiftSubscription(i).reason,'receiver_required');});
test('one month expiry derived',()=>{const i=base();i.months=1;assert.equal(checkGiftSubscription(i).derived.expiresAt,D(30));});
