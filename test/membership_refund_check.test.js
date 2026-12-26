'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');

const {validateRefundPolicy,checkRefund}=require('../scripts/membership_refund_check.js');
const D=(d)=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return{userId:'u1',tier:'entry',now:D(5),paidCents:1500,
 refundMethod:'original',paidAt:D(0),expiresAt:D(30)};}
test('within window full refund logic only',()=>{const r=checkRefund(base());
 assert.equal(r.decision,'full_refund_allowed_logic_only');assert.equal(r.derived.refundCents,1500);
 assert.equal(r.price,null);assert.equal(r.refundDelivered,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('after window prorated derived',()=>{const i=base();i.now=D(20);
 const r=checkRefund(i);assert.equal(r.decision,'prorated_refund_allowed_logic_only');
 assert.equal(r.derived.refundCents,500);});
test('free nothing to refund',()=>{const i=base();i.tier='free';i.paidCents=0;
 assert.equal(checkRefund(i).decision,'free_nothing_to_refund_logic_only');});
test('other method stops',()=>{const i=base();i.refundMethod='cash';
 assert.equal(checkRefund(i).reason,'refund_must_go_to_original_method');});
test('already refunded caps total',()=>{const i=base();i.alreadyRefundedCents=1000;
 assert.equal(checkRefund(i).derived.refundCents,500);});
test('fully refunded exhausted',()=>{const i=base();i.alreadyRefundedCents=1500;
 assert.equal(checkRefund(i).decision,'refund_exhausted_logic_only');});
test('already over paid stops',()=>{const i=base();i.alreadyRefundedCents=1501;
 assert.equal(checkRefund(i).reason,'already_refunded_out_of_range');});
test('expired period prorated zero',()=>{const i=base();i.now=D(30);
 assert.equal(checkRefund(i).derived.refundCents,0);});
test('reserved feature escalates',()=>{const i=base();i.feature='matrix_social';
 assert.equal(checkRefund(i).reason,'platform_reserved_escalate');});
test('policy bans other method',()=>{
 assert.equal(validateRefundPolicy({refundToOtherMethod:true}).ok,false);
 assert.equal(validateRefundPolicy({fullWindowMs:-1}).ok,false);
 assert.equal(validateRefundPolicy({}).configIsDraft,true);});
test('forbidden field by name only',()=>{const i=base();i.cardNumber='x';
 const r=checkRefund(i);assert.equal(r.field,'cardNumber');
 assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('invalid period stops',()=>{const i=base();i.expiresAt=D(0);
 assert.equal(checkRefund(i).reason,'invalid_refund_period');});
