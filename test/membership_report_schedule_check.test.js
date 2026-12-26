'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateReportSchedulePolicy,checkReportSchedule}=require('../scripts/membership_report_schedule_check.js');
function base(){return{userId:'u1',tier:'medium',frequency:'weekly',timezone:'Asia/Shanghai',recipients:['a@example.com','b@example.com'],existingSchedules:1};}
test('ready derived',()=>{const r=checkReportSchedule(base());assert.equal(r.decision,'report_schedule_ready_logic_only');assert.equal(r.derived.recipientCount,2);assert.equal(r.derived.remainingAfter,1);assert.equal(r.price,null);assert.equal(r.sellable,0);assert.equal(r.reportScheduleDelivered,false);assert.equal(r.flipsTrueNumber,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('free stops',()=>{const i=base();i.tier='free';i.existingSchedules=0;assert.equal(checkReportSchedule(i).reason,'schedule_count_over_tier_cap');});
test('bad frequency stops',()=>{const i=base();i.frequency='hourly';assert.equal(checkReportSchedule(i).reason,'frequency_not_whitelisted');});
test('no timezone stops',()=>{const i=base();i.timezone='无';assert.equal(checkReportSchedule(i).reason,'timezone_self_chosen_required');});
test('bad email stops',()=>{const i=base();i.recipients=['nope'];assert.equal(checkReportSchedule(i).reason,'recipient_email_invalid');});
test('too many recipients stops',()=>{const i=base();i.recipients=['1@e.com','2@e.com','3@e.com','4@e.com','5@e.com','6@e.com'];assert.equal(checkReportSchedule(i).reason,'recipients_over_cap');});
test('duplicate recipient deduped',()=>{const i=base();i.recipients=['A@example.com','a@example.com'];assert.equal(checkReportSchedule(i).derived.recipientCount,1);});
test('over schedules stops',()=>{const i=base();i.existingSchedules=3;assert.equal(checkReportSchedule(i).reason,'schedule_count_over_tier_cap');});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkReportSchedule(i).reason,'tier_invalid');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkReportSchedule(i).reason,'platform_reserved_escalate');});
test('policy bans',()=>{assert.equal(validateReportSchedulePolicy({guessTimezoneAllowed:true}).ok,false);assert.equal(validateReportSchedulePolicy({maxRecipients:0}).ok,false);assert.equal(validateReportSchedulePolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.token='x';const r=checkReportSchedule(i);assert.equal(r.field,'token');assert.equal(JSON.stringify(r).includes('"x"'),false);});
