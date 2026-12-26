'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateVoiceMinutesPolicy,checkVoiceMinutes}=require('../scripts/membership_voice_minutes_check.js');
function base(){return{userId:'u1',tier:'entry',used:290,request:10};}
test('ready derived remaining',()=>{const r=checkVoiceMinutes(base());assert.equal(r.decision,'voice_ready_logic_only');assert.equal(r.derived.remainingAfter,0);assert.equal(r.voiceMinutesDelivered,false);});
test('over stops',()=>{const i=base();i.request=11;assert.equal(checkVoiceMinutes(i).reason,'voice_minutes_exceeded');});
test('free ten',()=>{const i=base();i.tier='free';i.used=9;i.request=1;assert.equal(checkVoiceMinutes(i).derived.limit,10);});
test('advanced five thousand',()=>{const i=base();i.tier='advanced';i.used=0;i.request=5000;assert.equal(checkVoiceMinutes(i).ok,true);});
test('record needs consent',()=>{const i=base();i.record=true;assert.equal(checkVoiceMinutes(i).reason,'recording_consent_required');i.consent=true;assert.equal(checkVoiceMinutes(i).ok,true);});
test('no record no consent ok',()=>{assert.equal(checkVoiceMinutes(base()).ok,true);});
test('zero request stops',()=>{const i=base();i.request=0;assert.equal(checkVoiceMinutes(i).ok,false);});
test('medium thousand',()=>{const i=base();i.tier='medium';assert.equal(checkVoiceMinutes(i).derived.limit,1000);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkVoiceMinutes(i).reason,'platform_reserved_escalate');});
test('policy bans unlimited no-consent',()=>{assert.equal(validateVoiceMinutesPolicy({unlimitedAllowed:true}).ok,false);assert.equal(validateVoiceMinutesPolicy({recordWithoutConsent:true}).ok,false);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkVoiceMinutes(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('tier invalid stops',()=>{const i=base();i.tier='vip';assert.equal(checkVoiceMinutes(i).reason,'tier_invalid');});
