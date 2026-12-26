'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateDocumentSigningLimitPolicy,checkDocumentSigningLimit}=require('../scripts/membership_document_signing_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedSignings:1};}
test('ready derived remaining',()=>{const r=checkDocumentSigningLimit(base());assert.equal(r.derived.quota,5);assert.equal(r.derived.remaining,5-1);assert.equal(r.documentSigningLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedSignings=0;assert.equal(checkDocumentSigningLimit(i).derived.quota,0);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedSignings=0;assert.equal(checkDocumentSigningLimit(i).derived.quota,50);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedSignings=0;assert.equal(checkDocumentSigningLimit(i).derived.quota,500);});
test('at limit',()=>{const i=base();i.usedSignings=5;const r=checkDocumentSigningLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedSignings=5+1;const r=checkDocumentSigningLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedSignings=-1;assert.equal(checkDocumentSigningLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedSignings=1.5;assert.equal(checkDocumentSigningLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkDocumentSigningLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkDocumentSigningLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateDocumentSigningLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkDocumentSigningLimit(i).field,'secret');});
