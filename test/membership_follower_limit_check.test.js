'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateFollowerLimitPolicy,checkFollowerLimit}=require('../scripts/membership_follower_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedFollowers:1};}
test('ready derived remaining',()=>{const r=checkFollowerLimit(base());assert.equal(r.derived.quota,1000);assert.equal(r.derived.remaining,1000-1);assert.equal(r.followerLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedFollowers=0;assert.equal(checkFollowerLimit(i).derived.quota,100);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedFollowers=0;assert.equal(checkFollowerLimit(i).derived.quota,10000);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedFollowers=0;assert.equal(checkFollowerLimit(i).derived.quota,100000);});
test('at limit',()=>{const i=base();i.usedFollowers=1000;const r=checkFollowerLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedFollowers=1000+1;const r=checkFollowerLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedFollowers=-1;assert.equal(checkFollowerLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedFollowers=1.5;assert.equal(checkFollowerLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkFollowerLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkFollowerLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateFollowerLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkFollowerLimit(i).field,'secret');});
