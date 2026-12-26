'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateTimeTrackingEntryLimitPolicy,checkTimeTrackingEntryLimit}=require('../scripts/membership_time_tracking_entry_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedEntries:1};}
test('ready derived remaining',()=>{const r=checkTimeTrackingEntryLimit(base());assert.equal(r.derived.quota,1000);assert.equal(r.derived.remaining,1000-1);assert.equal(r.timeTrackingEntryLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedEntries=0;assert.equal(checkTimeTrackingEntryLimit(i).derived.quota,100);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedEntries=0;assert.equal(checkTimeTrackingEntryLimit(i).derived.quota,10000);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedEntries=0;assert.equal(checkTimeTrackingEntryLimit(i).derived.quota,100000);});
test('at limit',()=>{const i=base();i.usedEntries=1000;const r=checkTimeTrackingEntryLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedEntries=1000+1;const r=checkTimeTrackingEntryLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedEntries=-1;assert.equal(checkTimeTrackingEntryLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedEntries=1.5;assert.equal(checkTimeTrackingEntryLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkTimeTrackingEntryLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkTimeTrackingEntryLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateTimeTrackingEntryLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkTimeTrackingEntryLimit(i).field,'secret');});
