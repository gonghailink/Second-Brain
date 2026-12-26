'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {validateLoyaltyPolicy,checkLoyalty}=require('../scripts/membership_loyalty_check.js');
const D=(d)=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return {userId:'u1',tier:'free',now:D(0),activeMonths:24};}
test('gold derived',()=>{const r=checkLoyalty(base());assert.equal(r.derived.level,'gold');});
test('silver',()=>{const i=base();i.activeMonths=12;assert.equal(checkLoyalty(i).derived.level,'silver');});
test('bronze',()=>{const i=base();i.activeMonths=3;assert.equal(checkLoyalty(i).derived.level,'bronze');});
test('new free tier allowed',()=>{const i=base();i.activeMonths=0;assert.equal(checkLoyalty(i).derived.level,'new');});
test('negative stops',()=>{const i=base();i.activeMonths=-1;assert.equal(checkLoyalty(i).reason,'active_months_must_be_nonnegative_integer');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkLoyalty(i).reason,'platform_reserved_escalate');});
test('honest flags',()=>{const r=checkLoyalty(base());assert.equal(r.price,null);assert.equal(r.sellable,0);assert.equal(r.loyaltyDelivered,false);assert.equal(r.flipsTrueNumber,false);assert.equal(r.matrixSocial,'OFF_RESERVED');assert.equal(r.configIsDraft,true);});
test('policy bans and range',()=>{assert.equal(validateLoyaltyPolicy({paidTierOnly:true}).ok,false);assert.equal(validateLoyaltyPolicy({goldMonths:-1}).ok,false);assert.equal(validateLoyaltyPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkLoyalty(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('user required',()=>{const i=base();i.userId='';assert.equal(checkLoyalty(i).reason,'user_id_required');});
test('invalid now',()=>{const i=base();i.now='nope';assert.equal(checkLoyalty(i).reason,'invalid_now');});
test('policy invalid stops',()=>{const i=base();i.policy={paidTierOnly:true};assert.equal(checkLoyalty(i).reason,'policy_invalid');});
