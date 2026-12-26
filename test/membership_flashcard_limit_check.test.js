'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateFlashcardLimitPolicy,checkFlashcardLimit}=require('../scripts/membership_flashcard_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedFlashcards:1};}
test('ready derived remaining',()=>{const r=checkFlashcardLimit(base());assert.equal(r.derived.quota,1000);assert.equal(r.derived.remaining,1000-1);assert.equal(r.flashcardLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedFlashcards=0;assert.equal(checkFlashcardLimit(i).derived.quota,100);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedFlashcards=0;assert.equal(checkFlashcardLimit(i).derived.quota,10000);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedFlashcards=0;assert.equal(checkFlashcardLimit(i).derived.quota,100000);});
test('at limit',()=>{const i=base();i.usedFlashcards=1000;const r=checkFlashcardLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedFlashcards=1000+1;const r=checkFlashcardLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedFlashcards=-1;assert.equal(checkFlashcardLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedFlashcards=1.5;assert.equal(checkFlashcardLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkFlashcardLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkFlashcardLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateFlashcardLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkFlashcardLimit(i).field,'secret');});
