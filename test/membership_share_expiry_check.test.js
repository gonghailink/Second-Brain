'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateShareExpiryPolicy,checkShareExpiry}=require('../scripts/membership_share_expiry_check.js');
function base(){return{userId:'u1',tier:'entry',requestedDays:1};}
test('ready derived remaining',()=>{const r=checkShareExpiry(base());assert.equal(r.derived.quota,7);assert.equal(r.derived.remaining,7-1);assert.equal(r.shareExpiryDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.requestedDays=0;assert.equal(checkShareExpiry(i).derived.quota,1);});
test('medium quota',()=>{const i=base();i.tier='medium';i.requestedDays=0;assert.equal(checkShareExpiry(i).derived.quota,30);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.requestedDays=0;assert.equal(checkShareExpiry(i).derived.quota,365);});
test('at limit',()=>{const i=base();i.requestedDays=7;const r=checkShareExpiry(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.requestedDays=7+1;const r=checkShareExpiry(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.requestedDays=-1;assert.equal(checkShareExpiry(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.requestedDays=1.5;assert.equal(checkShareExpiry(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkShareExpiry(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkShareExpiry(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateShareExpiryPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkShareExpiry(i).field,'secret');});
