'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {validateBillingAnchorPolicy,checkBillingAnchor}=require('../scripts/membership_billing_anchor_check.js');
const D=(d)=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return {userId:'u1',tier:'entry',now:D(0),anchorDay:15};}
test('anchor kept',()=>{assert.equal(checkBillingAnchor(base()).decision,'billing_anchor_kept_logic_only');});
test('shift allowed',()=>{const i=base();i.requestedDay=20;assert.equal(checkBillingAnchor(i).decision,'billing_anchor_shift_allowed_logic_only');});
test('shift too large',()=>{const i=base();i.requestedDay=28;assert.equal(checkBillingAnchor(i).reason,'anchor_shift_too_large');});
test('day range',()=>{const i=base();i.anchorDay=31;assert.equal(checkBillingAnchor(i).reason,'anchor_day_1_to_28');});
test('free anchor kept',()=>{const i=base();i.tier='free';assert.equal(checkBillingAnchor(i).ok,true);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkBillingAnchor(i).reason,'platform_reserved_escalate');});
test('honest flags',()=>{const r=checkBillingAnchor(base());assert.equal(r.price,null);assert.equal(r.sellable,0);assert.equal(r.billingAnchorDelivered,false);assert.equal(r.flipsTrueNumber,false);assert.equal(r.matrixSocial,'OFF_RESERVED');assert.equal(r.configIsDraft,true);});
test('policy bans and range',()=>{assert.equal(validateBillingAnchorPolicy({anchorDrifts:true}).ok,false);assert.equal(validateBillingAnchorPolicy({maxShiftDays:-1}).ok,false);assert.equal(validateBillingAnchorPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkBillingAnchor(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('user required',()=>{const i=base();i.userId='';assert.equal(checkBillingAnchor(i).reason,'user_id_required');});
test('invalid now',()=>{const i=base();i.now='nope';assert.equal(checkBillingAnchor(i).reason,'invalid_now');});
test('policy invalid stops',()=>{const i=base();i.policy={anchorDrifts:true};assert.equal(checkBillingAnchor(i).reason,'policy_invalid');});
