'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');

const {validateCancellationPolicy,checkCancellation}=require('../scripts/membership_cancellation_check.js');
const D=(d)=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return{userId:'u1',tier:'entry',now:D(0),expiresAt:D(30),explicitConfirm:true};}
test('scheduled period end logic only',()=>{const r=checkCancellation(base());
 assert.equal(r.decision,'cancellation_scheduled_period_end_logic_only');
 assert.equal(r.derived.autoRenew,false);assert.equal(r.derived.accessUntilExpiry,true);
 assert.equal(r.dataRetained,true);assert.equal(r.cancellationDelivered,false);assert.equal(r.price,null);});
test('free nothing to cancel',()=>{const i=base();i.tier='free';
 assert.equal(checkCancellation(i).decision,'free_nothing_to_cancel_logic_only');});
test('explicit confirm required',()=>{const i=base();i.explicitConfirm=false;
 assert.equal(checkCancellation(i).reason,'explicit_confirm_required');});
test('already cancelled named',()=>{const i=base();i.alreadyCancelled=true;
 assert.equal(checkCancellation(i).decision,'already_cancelled_logic_only');});
test('immediate needs refund settled',()=>{const i=base();i.immediate=true;
 assert.equal(checkCancellation(i).reason,'immediate_cancellation_requires_refund_settled');});
test('immediate with refund settled',()=>{const i=base();i.immediate=true;i.refundSettled=true;
 assert.equal(checkCancellation(i).decision,'immediate_cancellation_logic_only');});
test('reason optional not blocking',()=>{const i=base();
 assert.equal(checkCancellation(i).derived.reasonGiven,false);});
test('expired expiry stops',()=>{const i=base();i.expiresAt=D(0);
 assert.equal(checkCancellation(i).reason,'invalid_expiry_for_cancellation');});
test('reserved feature escalates',()=>{const i=base();i.feature='matrix_social';
 assert.equal(checkCancellation(i).reason,'platform_reserved_escalate');});
test('policy bans dark patterns',()=>{
 assert.equal(validateCancellationPolicy({darkPatternRetention:true}).ok,false);
 assert.equal(validateCancellationPolicy({immediateByDefault:true}).ok,false);
 assert.equal(validateCancellationPolicy({}).configIsDraft,true);});
test('forbidden field by name only',()=>{const i=base();i.secret='x';
 const r=checkCancellation(i);assert.equal(r.field,'secret');
 assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('effective at expiry derived',()=>{
 assert.equal(checkCancellation(base()).derived.effectiveAt,D(30));});
