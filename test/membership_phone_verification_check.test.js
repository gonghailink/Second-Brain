'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validatePhoneVerificationPolicy,checkPhoneVerification}=require('../scripts/membership_phone_verification_check.js');
const H='c'.repeat(64);const T=s=>new Date(Date.UTC(2026,11,25)+s*1000).toISOString();
function base(){return{userId:'u1',tier:'entry',now:T(60),phone:'+8613800000000',codeHash:H,sentAt:T(0),attempts:0};}
test('sent logic only',()=>{const r=checkPhoneVerification(base());assert.equal(r.decision,'phone_code_sent_logic_only');assert.equal(r.derived.attemptsRemaining,5);assert.equal(r.price,null);assert.equal(r.phoneVerificationDelivered,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('e164 required',()=>{const i=base();i.phone='13800000000';assert.equal(checkPhoneVerification(i).reason,'phone_e164_required');});
test('one phone one account',()=>{const i=base();i.phoneBoundToOther=true;assert.equal(checkPhoneVerification(i).reason,'one_phone_one_account');});
test('hash only',()=>{const i=base();i.codeHash='123456';assert.equal(checkPhoneVerification(i).reason,'phone_code_hash_only');});
test('verified on match',()=>{const i=base();i.presentedHash=H;assert.equal(checkPhoneVerification(i).decision,'phone_verified_logic_only');});
test('mismatch named',()=>{const i=base();i.presentedHash='d'.repeat(64);assert.equal(checkPhoneVerification(i).decision,'phone_code_mismatch_logic_only');});
test('expired named',()=>{const i=base();i.now=T(601);assert.equal(checkPhoneVerification(i).decision,'phone_code_expired_logic_only');});
test('locked at max attempts',()=>{const i=base();i.attempts=5;assert.equal(checkPhoneVerification(i).decision,'phone_verification_locked_logic_only');});
test('resend cooldown derived',()=>{const i=base();i.now=T(30);i.resendRequested=true;const r=checkPhoneVerification(i);assert.equal(r.decision,'phone_resend_cooldown_logic_only');assert.equal(r.derived.cooldownRemainingSeconds,30);});
test('resend ready after cooldown',()=>{const i=base();i.resendRequested=true;assert.equal(checkPhoneVerification(i).decision,'phone_resend_ready_logic_only');});
test('policy bans plaintext shared',()=>{assert.equal(validatePhoneVerificationPolicy({plaintextCodeAllowed:true}).ok,false);assert.equal(validatePhoneVerificationPolicy({sharedPhoneAllowed:true}).ok,false);assert.equal(validatePhoneVerificationPolicy({maxAttempts:99}).ok,false);assert.equal(validatePhoneVerificationPolicy({}).configIsDraft,true);});
test('forbidden otp field',()=>{const i=base();i.otpCode='x';const r=checkPhoneVerification(i);assert.equal(r.field,'otpCode');assert.equal(JSON.stringify(r).includes('"x"'),false);});
