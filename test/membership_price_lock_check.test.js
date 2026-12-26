'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const{validatePriceLockPolicy,checkPriceLock}=require('../scripts/membership_price_lock_check.js');

const base=()=>({userId:'u1',tier:'entry',now:D(10),lockedPriceCents:1500,lockStartsAt:D(0),lockEndsAt:D(365)});
test('price locked logic only',()=>{const r=checkPriceLock(base());assert.equal(r.decision,'price_locked_logic_only');assert.equal(r.derived.lockedPriceCents,1500);assert.equal(r.price,null);assert.equal(r.priceLockDelivered,false);});
test('increase during lock stops',()=>{const i=base();i.proposedPriceCents=2000;assert.equal(checkPriceLock(i).reason,'no_increase_during_price_lock');});
test('decrease during lock allowed',()=>{const i=base();i.proposedPriceCents=1200;assert.equal(checkPriceLock(i).ok,true);});
test('expired named',()=>{const i=base();i.now=D(400);assert.equal(checkPriceLock(i).decision,'price_lock_expired_logic_only');});
test('notice due near end',()=>{const i=base();i.now=D(340);assert.equal(checkPriceLock(i).derived.noticeDue,true);});
test('free tier nonzero stops',()=>{const i=base();i.tier='free';assert.equal(checkPriceLock(i).reason,'free_tier_price_must_be_zero');});
test('free tier zero ok',()=>{const i=base();i.tier='free';i.lockedPriceCents=0;assert.equal(checkPriceLock(i).ok,true);});
test('negative cents stops',()=>{const i=base();i.lockedPriceCents=-1;assert.equal(checkPriceLock(i).reason,'locked_price_must_be_nonnegative_cents');});
test('bad window stops',()=>{const i=base();i.lockEndsAt=D(0);assert.equal(checkPriceLock(i).reason,'invalid_price_lock_window');});
test('reserved escalates',()=>{const i=base();i.features=['matrix_social'];assert.equal(checkPriceLock(i).reason,'platform_reserved_escalate');});
test('policy bans increase in lock',()=>{assert.equal(validatePriceLockPolicy({increaseDuringLockAllowed:true}).ok,false);assert.equal(validatePriceLockPolicy({noticeDays:1}).ok,false);});
test('forbidden by name only',()=>{const i=base();i.cardNumber='x';const r=checkPriceLock(i);assert.equal(r.field,'cardNumber');assert.equal(JSON.stringify(r).includes('"x"'),false);});
