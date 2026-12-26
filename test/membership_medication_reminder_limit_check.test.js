'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateMedicationReminderLimitPolicy,checkMedicationReminderLimit}=require('../scripts/membership_medication_reminder_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedMedicationReminders:1};}
test('ready derived remaining',()=>{const r=checkMedicationReminderLimit(base());assert.equal(r.derived.quota,50);assert.equal(r.derived.remaining,50-1);assert.equal(r.medicationReminderLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedMedicationReminders=0;assert.equal(checkMedicationReminderLimit(i).derived.quota,5);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedMedicationReminders=0;assert.equal(checkMedicationReminderLimit(i).derived.quota,500);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedMedicationReminders=0;assert.equal(checkMedicationReminderLimit(i).derived.quota,5000);});
test('at limit',()=>{const i=base();i.usedMedicationReminders=50;const r=checkMedicationReminderLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedMedicationReminders=50+1;const r=checkMedicationReminderLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedMedicationReminders=-1;assert.equal(checkMedicationReminderLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedMedicationReminders=1.5;assert.equal(checkMedicationReminderLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkMedicationReminderLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkMedicationReminderLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateMedicationReminderLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkMedicationReminderLimit(i).field,'secret');});
