'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');

const{validateParentalControlPolicy,checkParentalControl}=require('../scripts/membership_parental_control_check.js');
function base(){return{userId:'child1',tier:'free',guardianId:'parent1',guardianConsent:true,childAge:12,dailyMinutes:120,blockedCategories:['adult','gambling']};}
test('ready derived blocked count',()=>{const r=checkParentalControl(base());assert.equal(r.decision,'parental_control_ready_logic_only');assert.equal(r.derived.blockedCount,2);assert.equal(r.derived.childDataSold,false);assert.equal(r.price,null);assert.equal(r.parentalControlDelivered,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('no consent stops',()=>{const i=base();i.guardianConsent=false;assert.equal(checkParentalControl(i).reason,'guardian_consent_required');});
test('guardian same as child stops',()=>{const i=base();i.guardianId='child1';assert.equal(checkParentalControl(i).reason,'guardian_must_differ_from_child');});
test('adult age stops',()=>{const i=base();i.childAge=18;assert.equal(checkParentalControl(i).reason,'child_age_out_of_range');});
test('minutes over cap stops',()=>{const i=base();i.dailyMinutes=300;assert.equal(checkParentalControl(i).reason,'daily_minutes_out_of_range');});
test('bad category stops',()=>{const i=base();i.blockedCategories=['education'];assert.equal(checkParentalControl(i).reason,'blocked_category_invalid');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkParentalControl(i).reason,'platform_reserved_escalate');});
test('policy bans optional consent data sale',()=>{assert.equal(validateParentalControlPolicy({guardianConsentOptional:true}).ok,false);assert.equal(validateParentalControlPolicy({childDataSaleAllowed:true}).ok,false);assert.equal(validateParentalControlPolicy({maxDailyMinutes:9999}).ok,false);assert.equal(validateParentalControlPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkParentalControl(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('duplicate category stops',()=>{const i=base();i.blockedCategories=['adult','adult'];assert.equal(checkParentalControl(i).reason,'duplicate_blocked_category');});
test('custom minutes cap',()=>{const i=base();i.dailyMinutes=300;i.policy={maxDailyMinutes:360};assert.equal(checkParentalControl(i).ok,true);});
test('zero minutes allowed',()=>{const i=base();i.dailyMinutes=0;assert.equal(checkParentalControl(i).derived.dailyMinutes,0);});
