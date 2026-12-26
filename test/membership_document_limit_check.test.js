'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateDocumentLimitPolicy,checkDocumentLimit}=require('../scripts/membership_document_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedDocuments:1};}
test('ready derived remaining',()=>{const r=checkDocumentLimit(base());assert.equal(r.derived.quota,500);assert.equal(r.derived.remaining,500-1);assert.equal(r.documentLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedDocuments=0;assert.equal(checkDocumentLimit(i).derived.quota,50);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedDocuments=0;assert.equal(checkDocumentLimit(i).derived.quota,5000);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedDocuments=0;assert.equal(checkDocumentLimit(i).derived.quota,50000);});
test('at limit',()=>{const i=base();i.usedDocuments=500;const r=checkDocumentLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedDocuments=500+1;const r=checkDocumentLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedDocuments=-1;assert.equal(checkDocumentLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedDocuments=1.5;assert.equal(checkDocumentLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkDocumentLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkDocumentLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateDocumentLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkDocumentLimit(i).field,'secret');});
