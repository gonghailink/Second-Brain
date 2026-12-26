'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateSleepRecordLimitPolicy,checkSleepRecordLimit}=require('../scripts/membership_sleep_record_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedSleepRecords:1};}
test('ready derived remaining',()=>{const r=checkSleepRecordLimit(base());assert.equal(r.derived.quota,365);assert.equal(r.derived.remaining,365-1);assert.equal(r.sleepRecordLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedSleepRecords=0;assert.equal(checkSleepRecordLimit(i).derived.quota,30);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedSleepRecords=0;assert.equal(checkSleepRecordLimit(i).derived.quota,3650);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedSleepRecords=0;assert.equal(checkSleepRecordLimit(i).derived.quota,36500);});
test('at limit',()=>{const i=base();i.usedSleepRecords=365;const r=checkSleepRecordLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedSleepRecords=365+1;const r=checkSleepRecordLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedSleepRecords=-1;assert.equal(checkSleepRecordLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedSleepRecords=1.5;assert.equal(checkSleepRecordLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkSleepRecordLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkSleepRecordLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateSleepRecordLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkSleepRecordLimit(i).field,'secret');});
