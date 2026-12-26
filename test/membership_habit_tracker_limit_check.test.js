'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateHabitTrackerLimitPolicy,checkHabitTrackerLimit}=require('../scripts/membership_habit_tracker_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedHabits:1};}
test('ready derived remaining',()=>{const r=checkHabitTrackerLimit(base());assert.equal(r.derived.quota,20);assert.equal(r.derived.remaining,20-1);assert.equal(r.habitTrackerLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedHabits=0;assert.equal(checkHabitTrackerLimit(i).derived.quota,5);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedHabits=0;assert.equal(checkHabitTrackerLimit(i).derived.quota,100);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedHabits=0;assert.equal(checkHabitTrackerLimit(i).derived.quota,500);});
test('at limit',()=>{const i=base();i.usedHabits=20;const r=checkHabitTrackerLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedHabits=20+1;const r=checkHabitTrackerLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedHabits=-1;assert.equal(checkHabitTrackerLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedHabits=1.5;assert.equal(checkHabitTrackerLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkHabitTrackerLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkHabitTrackerLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateHabitTrackerLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkHabitTrackerLimit(i).field,'secret');});
