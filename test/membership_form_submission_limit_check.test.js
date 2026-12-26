'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateFormSubmissionLimitPolicy,checkFormSubmissionLimit}=require('../scripts/membership_form_submission_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedSubmissions:1};}
test('ready derived remaining',()=>{const r=checkFormSubmissionLimit(base());assert.equal(r.derived.quota,500);assert.equal(r.derived.remaining,500-1);assert.equal(r.formSubmissionLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedSubmissions=0;assert.equal(checkFormSubmissionLimit(i).derived.quota,50);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedSubmissions=0;assert.equal(checkFormSubmissionLimit(i).derived.quota,5000);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedSubmissions=0;assert.equal(checkFormSubmissionLimit(i).derived.quota,50000);});
test('at limit',()=>{const i=base();i.usedSubmissions=500;const r=checkFormSubmissionLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedSubmissions=500+1;const r=checkFormSubmissionLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedSubmissions=-1;assert.equal(checkFormSubmissionLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedSubmissions=1.5;assert.equal(checkFormSubmissionLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkFormSubmissionLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkFormSubmissionLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateFormSubmissionLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkFormSubmissionLimit(i).field,'secret');});
