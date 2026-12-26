'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateGoalLimitPolicy,checkGoalLimit}=require('../scripts/membership_goal_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedGoals:1};}
test('ready derived remaining',()=>{const r=checkGoalLimit(base());assert.equal(r.derived.quota,20);assert.equal(r.derived.remaining,20-1);assert.equal(r.goalLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedGoals=0;assert.equal(checkGoalLimit(i).derived.quota,3);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedGoals=0;assert.equal(checkGoalLimit(i).derived.quota,100);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedGoals=0;assert.equal(checkGoalLimit(i).derived.quota,500);});
test('at limit',()=>{const i=base();i.usedGoals=20;const r=checkGoalLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedGoals=20+1;const r=checkGoalLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedGoals=-1;assert.equal(checkGoalLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedGoals=1.5;assert.equal(checkGoalLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkGoalLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkGoalLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateGoalLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkGoalLimit(i).field,'secret');});
