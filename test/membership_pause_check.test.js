'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');

const {validatePausePolicy,checkPause}=require('../scripts/membership_pause_check.js');
const D=(d)=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return{userId:'u1',tier:'medium',now:D(0),resumeAt:D(30),pausesUsedThisYear:0};}
test('pause allowed logic only',()=>{const r=checkPause(base());
 assert.equal(r.decision,'pause_allowed_logic_only');assert.equal(r.derived.pauseDays,30);
 assert.equal(r.dataRetained,true);assert.equal(r.pauseDelivered,false);assert.equal(r.price,null);});
test('free no pause needed',()=>{const i=base();i.tier='free';
 assert.equal(checkPause(i).decision,'free_no_pause_needed_logic_only');});
test('already paused stops',()=>{const i=base();i.currentlyPaused=true;
 assert.equal(checkPause(i).reason,'already_paused');});
test('year limit reached named',()=>{const i=base();i.pausesUsedThisYear=2;
 assert.equal(checkPause(i).decision,'pause_limit_reached_logic_only');});
test('too long named',()=>{const i=base();i.resumeAt=D(120);
 assert.equal(checkPause(i).decision,'pause_too_long_logic_only');});
test('resume must be future',()=>{const i=base();i.resumeAt=D(0);
 assert.equal(checkPause(i).reason,'resume_must_be_future');});
test('switches closed data retained derived',()=>{
 assert.equal(checkPause(base()).derived.switchesDuringPause,'closed_data_retained');});
test('configurable limit',()=>{const i=base();i.pausesUsedThisYear=2;i.policy={maxPausesPerYear:3};
 assert.equal(checkPause(i).decision,'pause_allowed_logic_only');});
test('reserved feature escalates',()=>{const i=base();i.feature='matrix_social';
 assert.equal(checkPause(i).reason,'platform_reserved_escalate');});
test('policy bans data deletion',()=>{
 assert.equal(validatePausePolicy({pauseDeletesData:true}).ok,false);
 assert.equal(validatePausePolicy({maxPausesPerYear:99}).ok,false);
 assert.equal(validatePausePolicy({}).configIsDraft,true);});
test('forbidden field by name only',()=>{const i=base();i.token='x';
 const r=checkPause(i);assert.equal(r.field,'token');
 assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('invalid used stops',()=>{const i=base();i.pausesUsedThisYear=-1;
 assert.equal(checkPause(i).reason,'invalid_pauses_used');});
