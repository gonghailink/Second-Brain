'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validatePdfAnnotationLimitPolicy,checkPdfAnnotationLimit}=require('../scripts/membership_pdf_annotation_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedCount:1};}
test('ready derived remaining',()=>{const r=checkPdfAnnotationLimit(base());assert.equal(r.derived.quota,500);assert.equal(r.derived.remaining,500-1);assert.equal(r.pdfAnnotationLimitDelivered,false);assert.equal(r.price,null);assert.equal(r.sellable,0);});
test('free quota',()=>{const i=base();i.tier='free';i.usedCount=0;assert.equal(checkPdfAnnotationLimit(i).derived.quota,50);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedCount=0;assert.equal(checkPdfAnnotationLimit(i).derived.quota,5000);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedCount=0;assert.equal(checkPdfAnnotationLimit(i).derived.quota,50000);});
test('at limit',()=>{const i=base();i.usedCount=500;const r=checkPdfAnnotationLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedCount=500+1;const r=checkPdfAnnotationLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedCount=-1;assert.equal(checkPdfAnnotationLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedCount=1.5;assert.equal(checkPdfAnnotationLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkPdfAnnotationLimit(i).reason,'tier_invalid');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkPdfAnnotationLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validatePdfAnnotationLimitPolicy({quotaIsPromise:true}).ok,false);assert.equal(validatePdfAnnotationLimitPolicy({reservedMayReadOn:true}).ok,false);});
test('forbidden field nested',()=>{const i=base();i.meta={secret:'x'};const r=checkPdfAnnotationLimit(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
