'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateMeetingRecordingMinutesPolicy,checkMeetingRecordingMinutes}=require('../scripts/membership_meeting_recording_minutes_check.js');
function base(){return{userId:'u1',tier:'entry',usedMinutes:1};}
test('ready derived remaining',()=>{const r=checkMeetingRecordingMinutes(base());assert.equal(r.derived.quota,120);assert.equal(r.derived.remaining,120-1);assert.equal(r.meetingRecordingMinutesDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedMinutes=0;assert.equal(checkMeetingRecordingMinutes(i).derived.quota,0);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedMinutes=0;assert.equal(checkMeetingRecordingMinutes(i).derived.quota,1200);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedMinutes=0;assert.equal(checkMeetingRecordingMinutes(i).derived.quota,12000);});
test('at limit',()=>{const i=base();i.usedMinutes=120;const r=checkMeetingRecordingMinutes(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedMinutes=120+1;const r=checkMeetingRecordingMinutes(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedMinutes=-1;assert.equal(checkMeetingRecordingMinutes(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedMinutes=1.5;assert.equal(checkMeetingRecordingMinutes(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkMeetingRecordingMinutes(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkMeetingRecordingMinutes(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateMeetingRecordingMinutesPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkMeetingRecordingMinutes(i).field,'secret');});
