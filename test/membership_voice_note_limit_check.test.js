'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateVoiceNoteLimitPolicy,checkVoiceNoteLimit}=require('../scripts/membership_voice_note_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedVoiceNotes:1};}
test('ready derived remaining',()=>{const r=checkVoiceNoteLimit(base());assert.equal(r.derived.quota,200);assert.equal(r.derived.remaining,200-1);assert.equal(r.voiceNoteLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedVoiceNotes=0;assert.equal(checkVoiceNoteLimit(i).derived.quota,20);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedVoiceNotes=0;assert.equal(checkVoiceNoteLimit(i).derived.quota,2000);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedVoiceNotes=0;assert.equal(checkVoiceNoteLimit(i).derived.quota,20000);});
test('at limit',()=>{const i=base();i.usedVoiceNotes=200;const r=checkVoiceNoteLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedVoiceNotes=200+1;const r=checkVoiceNoteLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedVoiceNotes=-1;assert.equal(checkVoiceNoteLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedVoiceNotes=1.5;assert.equal(checkVoiceNoteLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkVoiceNoteLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkVoiceNoteLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateVoiceNoteLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkVoiceNoteLimit(i).field,'secret');});
