'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateFontLibraryLimitPolicy,checkFontLibraryLimit}=require('../scripts/membership_font_library_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedFonts:1};}
test('ready derived remaining',()=>{const r=checkFontLibraryLimit(base());assert.equal(r.derived.quota,50);assert.equal(r.derived.remaining,50-1);assert.equal(r.fontLibraryLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedFonts=0;assert.equal(checkFontLibraryLimit(i).derived.quota,5);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedFonts=0;assert.equal(checkFontLibraryLimit(i).derived.quota,200);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedFonts=0;assert.equal(checkFontLibraryLimit(i).derived.quota,1000);});
test('at limit',()=>{const i=base();i.usedFonts=50;const r=checkFontLibraryLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedFonts=50+1;const r=checkFontLibraryLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedFonts=-1;assert.equal(checkFontLibraryLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedFonts=1.5;assert.equal(checkFontLibraryLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkFontLibraryLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkFontLibraryLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateFontLibraryLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkFontLibraryLimit(i).field,'secret');});
