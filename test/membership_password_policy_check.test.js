'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');

const{validatePasswordPolicyPolicy,checkPasswordPolicy}=require('../scripts/membership_password_policy_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return{userId:'u1',tier:'free',now:D(0),length:14,hasUpper:true,hasLower:true,hasDigit:true,hasSymbol:false};}
test('ready derived score',()=>{const r=checkPasswordPolicy(base());assert.equal(r.decision,'password_policy_ready_logic_only');assert.equal(r.derived.classes,3);assert.equal(r.derived.score,86);assert.equal(r.price,null);assert.equal(r.passwordPolicyDelivered,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('too short stops',()=>{const i=base();i.length=9;assert.equal(checkPasswordPolicy(i).reason,'password_too_short');});
test('classes insufficient stops',()=>{const i=base();i.hasDigit=false;assert.equal(checkPasswordPolicy(i).reason,'password_classes_insufficient');});
test('breached stops',()=>{const i=base();i.breached=true;assert.equal(checkPasswordPolicy(i).reason,'password_breached_rejected');});
test('reuse stops',()=>{const i=base();i.reusedRecent=true;assert.equal(checkPasswordPolicy(i).reason,'password_reuse_rejected');});
test('four classes score cap',()=>{const i=base();i.hasSymbol=true;i.length=20;assert.equal(checkPasswordPolicy(i).derived.score,100);});
test('custom min length',()=>{const i=base();i.policy={minLength:16};assert.equal(checkPasswordPolicy(i).reason,'password_too_short');});
test('invalid tier stops',()=>{const i=base();i.tier='gold';assert.equal(checkPasswordPolicy(i).reason,'tier_invalid');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkPasswordPolicy(i).reason,'platform_reserved_escalate');});
test('policy bans plaintext',()=>{assert.equal(validatePasswordPolicyPolicy({plaintextStorageAllowed:true}).ok,false);assert.equal(validatePasswordPolicyPolicy({minLength:4}).ok,false);assert.equal(validatePasswordPolicyPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.password='x';const r=checkPasswordPolicy(i);assert.equal(r.field,'password');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('expiry derived',()=>{assert.equal(checkPasswordPolicy(base()).derived.expiresAt,D(365));});
