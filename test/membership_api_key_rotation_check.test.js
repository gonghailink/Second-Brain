'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');

const {validateApiKeyRotationPolicy,checkApiKeyRotation}=require('../scripts/membership_api_key_rotation_check.js');
const D=(d)=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return{userId:'u1',tier:'medium',now:D(10),createdAt:D(0),
 keyFingerprint:'f'.repeat(64),keyHome:'personal_center'};}
test('not due logic only',()=>{const r=checkApiKeyRotation(base());
 assert.equal(r.decision,'rotation_not_due_logic_only');assert.equal(r.derived.keyAgeDays,10);
 assert.equal(r.price,null);assert.equal(r.apiKeyRotationDelivered,false);});
test('due after 90 days',()=>{const i=base();i.now=D(95);
 assert.equal(checkApiKeyRotation(i).decision,'rotation_due_logic_only');});
test('leak revokes immediately no grace',()=>{const i=base();i.leakSuspected=true;
 const r=checkApiKeyRotation(i);assert.equal(r.decision,'revoke_immediately_logic_only');
 assert.equal(r.derived.oldKeyGraceMs,0);});
test('plaintext key field rejected',()=>{const i=base();i.apiKey='x';
 const r=checkApiKeyRotation(i);assert.equal(r.reason,'forbidden_field_present');
 assert.equal(r.field,'apiKey');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('fingerprint must be hash',()=>{const i=base();i.keyFingerprint='sk-live-123';
 assert.equal(checkApiKeyRotation(i).reason,'key_fingerprint_must_be_64hex');});
test('key home personal center only',()=>{const i=base();i.keyHome='cockpit';
 assert.equal(checkApiKeyRotation(i).reason,'key_home_must_be_personal_center');});
test('rotate due date derived',()=>{
 assert.equal(checkApiKeyRotation(base()).derived.rotateDueAt,D(90));});
test('configurable rotate period',()=>{const i=base();i.policy={rotateMs:7*24*3600*1000};
 assert.equal(checkApiKeyRotation(i).decision,'rotation_due_logic_only');});
test('reserved feature escalates',()=>{const i=base();i.feature='matrix_social';
 assert.equal(checkApiKeyRotation(i).reason,'platform_reserved_escalate');});
test('policy bans plaintext storage',()=>{
 assert.equal(validateApiKeyRotationPolicy({plaintextKeyStored:true}).ok,false);
 assert.equal(validateApiKeyRotationPolicy({rotateMs:1}).ok,false);
 assert.equal(validateApiKeyRotationPolicy({}).configIsDraft,true);});
test('future created stops',()=>{const i=base();i.createdAt=D(20);
 assert.equal(checkApiKeyRotation(i).reason,'invalid_key_created_at');});
test('old key grace default derived',()=>{
 assert.equal(checkApiKeyRotation(base()).derived.oldKeyGraceMs,24*3600*1000);});
