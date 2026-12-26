'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateLandingPageLimitPolicy,checkLandingPageLimit}=require('../scripts/membership_landing_page_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedPages:1};}
test('ready derived remaining',()=>{const r=checkLandingPageLimit(base());assert.equal(r.derived.quota,5);assert.equal(r.derived.remaining,5-1);assert.equal(r.landingPageLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedPages=0;assert.equal(checkLandingPageLimit(i).derived.quota,1);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedPages=0;assert.equal(checkLandingPageLimit(i).derived.quota,20);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedPages=0;assert.equal(checkLandingPageLimit(i).derived.quota,100);});
test('at limit',()=>{const i=base();i.usedPages=5;const r=checkLandingPageLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedPages=5+1;const r=checkLandingPageLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedPages=-1;assert.equal(checkLandingPageLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedPages=1.5;assert.equal(checkLandingPageLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkLandingPageLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkLandingPageLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateLandingPageLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkLandingPageLimit(i).field,'secret');});
