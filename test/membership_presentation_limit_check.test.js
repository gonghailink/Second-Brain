'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validatePresentationLimitPolicy,checkPresentationLimit}=require('../scripts/membership_presentation_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedPresentations:1};}
test('ready derived remaining',()=>{const r=checkPresentationLimit(base());assert.equal(r.derived.quota,100);assert.equal(r.derived.remaining,100-1);assert.equal(r.presentationLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedPresentations=0;assert.equal(checkPresentationLimit(i).derived.quota,10);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedPresentations=0;assert.equal(checkPresentationLimit(i).derived.quota,1000);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedPresentations=0;assert.equal(checkPresentationLimit(i).derived.quota,10000);});
test('at limit',()=>{const i=base();i.usedPresentations=100;const r=checkPresentationLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedPresentations=100+1;const r=checkPresentationLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedPresentations=-1;assert.equal(checkPresentationLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedPresentations=1.5;assert.equal(checkPresentationLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkPresentationLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkPresentationLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validatePresentationLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkPresentationLimit(i).field,'secret');});
