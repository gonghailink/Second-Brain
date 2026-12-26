'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateCodeSnippetLimitPolicy,checkCodeSnippetLimit}=require('../scripts/membership_code_snippet_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedCodeSnippets:1};}
test('ready derived remaining',()=>{const r=checkCodeSnippetLimit(base());assert.equal(r.derived.quota,200);assert.equal(r.derived.remaining,200-1);assert.equal(r.codeSnippetLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedCodeSnippets=0;assert.equal(checkCodeSnippetLimit(i).derived.quota,20);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedCodeSnippets=0;assert.equal(checkCodeSnippetLimit(i).derived.quota,2000);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedCodeSnippets=0;assert.equal(checkCodeSnippetLimit(i).derived.quota,20000);});
test('at limit',()=>{const i=base();i.usedCodeSnippets=200;const r=checkCodeSnippetLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedCodeSnippets=200+1;const r=checkCodeSnippetLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedCodeSnippets=-1;assert.equal(checkCodeSnippetLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedCodeSnippets=1.5;assert.equal(checkCodeSnippetLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkCodeSnippetLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkCodeSnippetLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateCodeSnippetLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkCodeSnippetLimit(i).field,'secret');});
