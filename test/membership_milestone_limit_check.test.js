'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateMilestoneLimitPolicy,checkMilestoneLimit}=require('../scripts/membership_milestone_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedMilestones:1};}
test('ready derived remaining',()=>{const r=checkMilestoneLimit(base());assert.equal(r.derived.quota,100);assert.equal(r.derived.remaining,100-1);assert.equal(r.milestoneLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedMilestones=0;assert.equal(checkMilestoneLimit(i).derived.quota,10);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedMilestones=0;assert.equal(checkMilestoneLimit(i).derived.quota,1000);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedMilestones=0;assert.equal(checkMilestoneLimit(i).derived.quota,10000);});
test('at limit',()=>{const i=base();i.usedMilestones=100;const r=checkMilestoneLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedMilestones=100+1;const r=checkMilestoneLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedMilestones=-1;assert.equal(checkMilestoneLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedMilestones=1.5;assert.equal(checkMilestoneLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkMilestoneLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkMilestoneLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateMilestoneLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkMilestoneLimit(i).field,'secret');});
