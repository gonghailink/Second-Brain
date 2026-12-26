'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');

const {validateCouponPolicy,checkCoupon}=require('../scripts/membership_coupon_check.js');
const D=(d)=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return{userId:'u1',tier:'entry',now:D(0),couponHash:'c'.repeat(64),
 listCents:1500,discountPct:20,expiresAt:D(30)};}
test('coupon applied derived payable',()=>{const r=checkCoupon(base());
 assert.equal(r.decision,'coupon_applied_logic_only');
 assert.equal(r.derived.discountCents,300);assert.equal(r.derived.payableCents,1200);
 assert.equal(r.price,null);assert.equal(r.couponDelivered,false);});
test('free no coupon',()=>{const i=base();i.tier='free';
 assert.equal(checkCoupon(i).decision,'free_no_coupon_logic_only');});
test('expired named',()=>{const i=base();i.now=D(40);
 assert.equal(checkCoupon(i).decision,'coupon_expired_logic_only');});
test('already redeemed named',()=>{const i=base();i.alreadyRedeemed=true;
 assert.equal(checkCoupon(i).decision,'coupon_already_redeemed_logic_only');});
test('discount over cap stops',()=>{const i=base();i.discountPct=95;
 assert.equal(checkCoupon(i).reason,'discount_exceeds_cap');});
test('raw code not accepted only hash',()=>{const i=base();i.couponHash='SAVE20';
 assert.equal(checkCoupon(i).reason,'coupon_hash_must_be_64hex');});
test('floor rounding derived',()=>{const i=base();i.listCents=999;i.discountPct=10;
 assert.equal(checkCoupon(i).derived.discountCents,99);});
test('not stackable derived',()=>{assert.equal(checkCoupon(base()).derived.stackable,false);});
test('reserved feature escalates',()=>{const i=base();i.feature='matrix_social';
 assert.equal(checkCoupon(i).reason,'platform_reserved_escalate');});
test('policy bans stacking',()=>{
 assert.equal(validateCouponPolicy({stackable:true}).ok,false);
 assert.equal(validateCouponPolicy({maxDiscountPct:100}).ok,false);
 assert.equal(validateCouponPolicy({}).configIsDraft,true);});
test('forbidden field by name only',()=>{const i=base();i.token='x';
 const r=checkCoupon(i);assert.equal(r.field,'token');
 assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('invalid list stops',()=>{const i=base();i.listCents=0;
 assert.equal(checkCoupon(i).reason,'list_cents_must_be_positive_integer');});
