'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateReminderLimitPolicy:validate,checkReminderLimit:check}=require('../scripts/membership_reminder_limit_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const H='e'.repeat(64);
function base(){return {userId:'u1',tier:'medium',now:D(0),usedReminders:499,leadDays:30,dueAt:D(40)};}
test('ready derived',()=>{const i=base();const r=check(i);assert.equal(r.decision,'reminder_create_ready_logic_only');assert.equal(r.derived.remainingAfter,0);assert.equal(r.derived.remindAt,D(10));assert.equal(r.reminderLimitDelivered,false);});
test('limit reached stops',()=>{const i=base();const r=check(i);i.usedReminders=500;assert.equal(check(i).reason,'reminder_limit_reached');});
test('lead stops',()=>{const i=base();const r=check(i);i.leadDays=31;assert.equal(check(i).reason,'reminder_lead_exceeded');});
test('free lead derived',()=>{const i=base();const r=check(i);i.tier='free';i.usedReminders=0;i.leadDays=1;assert.equal(check(i).derived.maxLeadDays,1);});
test('past due stops',()=>{const i=base();const r=check(i);i.dueAt=D(0);assert.equal(check(i).reason,'due_at_must_be_future');});
test('negative lead stops',()=>{const i=base();const r=check(i);i.leadDays=-1;assert.equal(check(i).reason,'lead_days_invalid');});
test('custom limits',()=>{const i=base();const r=check(i);i.policy={limits:[1,2,600,4]};assert.equal(check(i).derived.limit,600);});
test('reserved escalates',()=>{const i=base();const r=check(i);i.feature='matrix_social';assert.equal(check(i).reason,'platform_reserved_escalate');});
test('policy bans unlimited',()=>{const i=base();const r=check(i);assert.equal(validate({unlimitedRemindersAllowed:true}).ok,false);assert.equal(validate({maxLeadDays:[1,2,3]}).ok,false);});
test('forbidden by name only',()=>{const i=base();const r=check(i);i.cookie='ZZSECRETZZ';const x=check(i);assert.equal(x.field,'cookie');assert.equal(JSON.stringify(x).includes('ZZSECRETZZ'),false);});
test('advanced lead',()=>{const i=base();const r=check(i);i.tier='advanced';i.usedReminders=0;i.leadDays=90;i.dueAt=D(100);assert.equal(check(i).derived.maxLeadDays,90);});
test('bool used stops',()=>{const i=base();const r=check(i);i.usedReminders=true;assert.equal(check(i).reason,'used_reminders_invalid');});
