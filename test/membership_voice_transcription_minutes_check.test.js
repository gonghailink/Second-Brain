'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateVoiceTranscriptionMinutesPolicy,checkVoiceTranscriptionMinutes}=require('../scripts/membership_voice_transcription_minutes_check.js');
function base(){return{userId:'u1',tier:'entry',usedCount:1};}
test('ready derived remaining',()=>{const r=checkVoiceTranscriptionMinutes(base());assert.equal(r.derived.quota,120);assert.equal(r.derived.remaining,120-1);assert.equal(r.voiceTranscriptionMinutesDelivered,false);assert.equal(r.price,null);assert.equal(r.sellable,0);});
test('free quota',()=>{const i=base();i.tier='free';i.usedCount=0;assert.equal(checkVoiceTranscriptionMinutes(i).derived.quota,10);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedCount=0;assert.equal(checkVoiceTranscriptionMinutes(i).derived.quota,1200);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedCount=0;assert.equal(checkVoiceTranscriptionMinutes(i).derived.quota,12000);});
test('at limit',()=>{const i=base();i.usedCount=120;const r=checkVoiceTranscriptionMinutes(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedCount=120+1;const r=checkVoiceTranscriptionMinutes(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedCount=-1;assert.equal(checkVoiceTranscriptionMinutes(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedCount=1.5;assert.equal(checkVoiceTranscriptionMinutes(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkVoiceTranscriptionMinutes(i).reason,'tier_invalid');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkVoiceTranscriptionMinutes(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateVoiceTranscriptionMinutesPolicy({quotaIsPromise:true}).ok,false);assert.equal(validateVoiceTranscriptionMinutesPolicy({reservedMayReadOn:true}).ok,false);});
test('forbidden field nested',()=>{const i=base();i.meta={secret:'x'};const r=checkVoiceTranscriptionMinutes(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
