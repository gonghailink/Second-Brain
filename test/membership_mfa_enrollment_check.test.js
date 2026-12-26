'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');

const{validateMfaEnrollmentPolicy,checkMfaEnrollment}=require('../scripts/membership_mfa_enrollment_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const H='d'.repeat(64);
function base(){return{userId:'u1',tier:'free',now:D(0),method:'totp',verified:true,deviceHash:H,recoveryCodesSaved:true};}
test('ready derived codes',()=>{const r=checkMfaEnrollment(base());assert.equal(r.decision,'mfa_enrollment_ready_logic_only');assert.equal(r.derived.recoveryCodeCount,10);assert.equal(r.derived.strongFactor,true);assert.equal(r.price,null);assert.equal(r.mfaEnrollmentDelivered,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('sms method stops',()=>{const i=base();i.method='sms';assert.equal(checkMfaEnrollment(i).reason,'mfa_method_not_allowed');});
test('unverified stops',()=>{const i=base();i.verified=false;assert.equal(checkMfaEnrollment(i).reason,'mfa_verification_required');});
test('missing hash stops',()=>{const i=base();i.deviceHash='x';assert.equal(checkMfaEnrollment(i).reason,'device_hash_required');});
test('codes not saved stops',()=>{const i=base();i.recoveryCodesSaved=false;assert.equal(checkMfaEnrollment(i).reason,'recovery_codes_save_required');});
test('passkey ok',()=>{const i=base();i.method='passkey';assert.equal(checkMfaEnrollment(i).ok,true);});
test('custom code count',()=>{const i=base();i.policy={recoveryCodeCount:8};assert.equal(checkMfaEnrollment(i).derived.recoveryCodeCount,8);});
test('invalid tier stops',()=>{const i=base();i.tier='gold';assert.equal(checkMfaEnrollment(i).reason,'tier_invalid');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkMfaEnrollment(i).reason,'platform_reserved_escalate');});
test('policy bans sms only',()=>{assert.equal(validateMfaEnrollmentPolicy({smsOnlyAllowed:true}).ok,false);assert.equal(validateMfaEnrollmentPolicy({recoveryCodeCount:99}).ok,false);assert.equal(validateMfaEnrollmentPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkMfaEnrollment(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('enrolled at derived',()=>{assert.equal(checkMfaEnrollment(base()).derived.enrolledAt,D(0));});
