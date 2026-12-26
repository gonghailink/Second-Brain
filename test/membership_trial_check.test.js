'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');

const {validateTrialPolicy,checkTrial}=require('../scripts/membership_trial_check.js');
const D=(d)=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return{userId:'u1',tier:'free',now:D(5),startedAt:D(0),
 identityHash:'a'.repeat(64),priorTrialIdentityHashes:[]};}
test('trial active no auto charge',()=>{const r=checkTrial(base());
 assert.equal(r.decision,'trial_active_logic_only');assert.equal(r.derived.autoCharge,false);
 assert.equal(r.trialDelivered,false);assert.equal(r.price,null);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('trial expired no charge',()=>{const i=base();i.now=D(20);
 assert.equal(checkTrial(i).decision,'trial_expired_no_charge_logic_only');});
test('already used by hash',()=>{const i=base();i.priorTrialIdentityHashes=['a'.repeat(64)];
 assert.equal(checkTrial(i).decision,'trial_already_used_logic_only');});
test('conversion needs payment confirmed',()=>{const i=base();i.paymentConfirmed=true;
 assert.equal(checkTrial(i).decision,'trial_converted_paid_logic_only');});
test('identity must be hash not raw',()=>{const i=base();i.identityHash='user@example.com';
 assert.equal(checkTrial(i).reason,'identity_hash_must_be_64hex');});
test('trial end derived',()=>{assert.equal(checkTrial(base()).derived.trialEndsAt,D(14));});
test('configurable trial length',()=>{const i=base();i.now=D(20);i.policy={trialMs:30*24*3600*1000};
 assert.equal(checkTrial(i).decision,'trial_active_logic_only');});
test('future start stops',()=>{const i=base();i.startedAt=D(9);
 assert.equal(checkTrial(i).reason,'invalid_trial_start');});
test('reserved feature escalates',()=>{const i=base();i.feature='matrix_social';
 assert.equal(checkTrial(i).reason,'platform_reserved_escalate');});
test('policy bans auto charge and repeat',()=>{
 assert.equal(validateTrialPolicy({autoChargeAfterTrial:true}).ok,false);
 assert.equal(validateTrialPolicy({repeatTrialAllowed:true}).ok,false);
 assert.equal(validateTrialPolicy({}).configIsDraft,true);});
test('forbidden field by name only',()=>{const i=base();i.password='x';
 const r=checkTrial(i);assert.equal(r.field,'password');
 assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('subset switches derived',()=>{
 assert.equal(checkTrial(base()).derived.switchesDuringTrial,'trial_subset');});
