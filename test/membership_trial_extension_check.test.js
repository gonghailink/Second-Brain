'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');

const{validateTrialExtensionPolicy,checkTrialExtension}=require('../scripts/membership_trial_extension_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return{userId:'u1',tier:'free',now:D(0),trialEndsAt:D(3),extensionsUsed:0,extensionDays:7,reason:'need more evaluation time'};}
test('ready derived new end',()=>{const r=checkTrialExtension(base());assert.equal(r.decision,'trial_extension_ready_logic_only');assert.equal(r.derived.newTrialEndsAt,D(10));assert.equal(r.derived.extensionsRemaining,0);assert.equal(r.derived.autoCharge,false);assert.equal(r.price,null);assert.equal(r.trialExtensionDelivered,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('ended trial stops',()=>{const i=base();i.trialEndsAt=D(-1);assert.equal(checkTrialExtension(i).reason,'trial_already_ended');});
test('limit reached stops',()=>{const i=base();i.extensionsUsed=1;assert.equal(checkTrialExtension(i).reason,'trial_extension_limit_reached');});
test('days over cap stops',()=>{const i=base();i.extensionDays=8;assert.equal(checkTrialExtension(i).reason,'extension_days_out_of_range');});
test('reason required',()=>{const i=base();i.reason='todo';assert.equal(checkTrialExtension(i).reason,'extension_reason_required');});
test('custom cap allows more',()=>{const i=base();i.extensionDays=14;i.policy={maxExtensionDays:14};assert.equal(checkTrialExtension(i).derived.newTrialEndsAt,D(17));});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkTrialExtension(i).reason,'platform_reserved_escalate');});
test('policy bans unlimited and auto charge',()=>{assert.equal(validateTrialExtensionPolicy({unlimitedExtensionsAllowed:true}).ok,false);assert.equal(validateTrialExtensionPolicy({autoChargeOnExtension:true}).ok,false);assert.equal(validateTrialExtensionPolicy({maxExtensionDays:99}).ok,false);assert.equal(validateTrialExtensionPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.token='x';const r=checkTrialExtension(i);assert.equal(r.field,'token');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('missing trial end stops',()=>{const i=base();delete i.trialEndsAt;assert.equal(checkTrialExtension(i).reason,'trial_end_required');});
test('zero days stops',()=>{const i=base();i.extensionDays=0;assert.equal(checkTrialExtension(i).reason,'extension_days_out_of_range');});
test('remaining derived with custom max',()=>{const i=base();i.policy={maxExtensions:3};assert.equal(checkTrialExtension(i).derived.extensionsRemaining,2);});
