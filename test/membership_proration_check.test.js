'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {validateProrationPolicy,checkProration}=require('../scripts/membership_proration_check.js');
const D=(d)=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return {userId:'u1',tier:'entry',now:D(0),fromTier:'entry',toTier:'medium',oldCents:1500,newCents:3500,remainingDays:15,paymentConfirmed:true};}
test('upgrade prorated derived',()=>{const r=checkProration(base());assert.equal(r.decision,'proration_upgrade_ready_logic_only');assert.equal(r.derived.creditCents,750);assert.equal(r.derived.chargeDueCents,1000);});
test('downgrade scheduled',()=>{const i=base();i.fromTier='medium';i.toTier='entry';i.oldCents=3500;i.newCents=1500;assert.equal(checkProration(i).decision,'proration_downgrade_scheduled_logic_only');});
test('same tier stops',()=>{const i=base();i.toTier='entry';assert.equal(checkProration(i).reason,'tier_change_required');});
test('unconfirmed upgrade stops',()=>{const i=base();i.paymentConfirmed=false;assert.equal(checkProration(i).reason,'upgrade_requires_confirmed_payment');});
test('remaining out of range',()=>{const i=base();i.remainingDays=31;assert.equal(checkProration(i).reason,'remaining_days_out_of_range');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkProration(i).reason,'platform_reserved_escalate');});
test('honest flags',()=>{const r=checkProration(base());assert.equal(r.price,null);assert.equal(r.sellable,0);assert.equal(r.prorationDelivered,false);assert.equal(r.flipsTrueNumber,false);assert.equal(r.matrixSocial,'OFF_RESERVED');assert.equal(r.configIsDraft,true);});
test('policy bans and range',()=>{assert.equal(validateProrationPolicy({midCycleFullCharge:true}).ok,false);assert.equal(validateProrationPolicy({windowDays:-1}).ok,false);assert.equal(validateProrationPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkProration(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('user required',()=>{const i=base();i.userId='';assert.equal(checkProration(i).reason,'user_id_required');});
test('invalid now',()=>{const i=base();i.now='nope';assert.equal(checkProration(i).reason,'invalid_now');});
test('policy invalid stops',()=>{const i=base();i.policy={midCycleFullCharge:true};assert.equal(checkProration(i).reason,'policy_invalid');});
