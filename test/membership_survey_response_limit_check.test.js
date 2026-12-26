'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateSurveyResponseLimitPolicy,checkSurveyResponseLimit}=require('../scripts/membership_survey_response_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedResponses:1};}
test('ready derived remaining',()=>{const r=checkSurveyResponseLimit(base());assert.equal(r.derived.quota,1000);assert.equal(r.derived.remaining,1000-1);assert.equal(r.surveyResponseLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedResponses=0;assert.equal(checkSurveyResponseLimit(i).derived.quota,50);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedResponses=0;assert.equal(checkSurveyResponseLimit(i).derived.quota,10000);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedResponses=0;assert.equal(checkSurveyResponseLimit(i).derived.quota,100000);});
test('at limit',()=>{const i=base();i.usedResponses=1000;const r=checkSurveyResponseLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedResponses=1000+1;const r=checkSurveyResponseLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedResponses=-1;assert.equal(checkSurveyResponseLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedResponses=1.5;assert.equal(checkSurveyResponseLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkSurveyResponseLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkSurveyResponseLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateSurveyResponseLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkSurveyResponseLimit(i).field,'secret');});
