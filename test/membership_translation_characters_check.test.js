'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateTranslationCharactersPolicy,checkTranslationCharacters}=require('../scripts/membership_translation_characters_check.js');
function base(){return{userId:'u1',tier:'entry',usedCount:1};}
test('ready derived remaining',()=>{const r=checkTranslationCharacters(base());assert.equal(r.derived.quota,20000);assert.equal(r.derived.remaining,20000-1);assert.equal(r.translationCharactersDelivered,false);assert.equal(r.price,null);assert.equal(r.sellable,0);});
test('free quota',()=>{const i=base();i.tier='free';i.usedCount=0;assert.equal(checkTranslationCharacters(i).derived.quota,1000);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedCount=0;assert.equal(checkTranslationCharacters(i).derived.quota,200000);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedCount=0;assert.equal(checkTranslationCharacters(i).derived.quota,2000000);});
test('at limit',()=>{const i=base();i.usedCount=20000;const r=checkTranslationCharacters(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedCount=20000+1;const r=checkTranslationCharacters(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedCount=-1;assert.equal(checkTranslationCharacters(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedCount=1.5;assert.equal(checkTranslationCharacters(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkTranslationCharacters(i).reason,'tier_invalid');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkTranslationCharacters(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateTranslationCharactersPolicy({quotaIsPromise:true}).ok,false);assert.equal(validateTranslationCharactersPolicy({reservedMayReadOn:true}).ok,false);});
test('forbidden field nested',()=>{const i=base();i.meta={secret:'x'};const r=checkTranslationCharacters(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
