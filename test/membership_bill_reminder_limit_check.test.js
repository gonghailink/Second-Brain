'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateBillReminderLimitPolicy,checkBillReminderLimit}=require('../scripts/membership_bill_reminder_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedBillReminders:1};}
test('ready derived remaining',()=>{const r=checkBillReminderLimit(base());assert.equal(r.derived.quota,50);assert.equal(r.derived.remaining,50-1);assert.equal(r.billReminderLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedBillReminders=0;assert.equal(checkBillReminderLimit(i).derived.quota,5);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedBillReminders=0;assert.equal(checkBillReminderLimit(i).derived.quota,500);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedBillReminders=0;assert.equal(checkBillReminderLimit(i).derived.quota,5000);});
test('at limit',()=>{const i=base();i.usedBillReminders=50;const r=checkBillReminderLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedBillReminders=50+1;const r=checkBillReminderLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedBillReminders=-1;assert.equal(checkBillReminderLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedBillReminders=1.5;assert.equal(checkBillReminderLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkBillReminderLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkBillReminderLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateBillReminderLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkBillReminderLimit(i).field,'secret');});
