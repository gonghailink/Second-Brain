'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateAutoRenewConsentPolicy,checkAutoRenewConsent}=require('../scripts/membership_auto_renew_consent_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return{userId:'u1',tier:'entry',now:D(0),renewalAt:D(30),explicitConsent:true,consentVersion:'terms-v3',currentTermsVersion:'terms-v3',consentAt:D(-10)};}
test('consented derived',()=>{const r=checkAutoRenewConsent(base());assert.equal(r.decision,'auto_renew_consented_logic_only');assert.equal(r.derived.willRenew,true);assert.equal(r.derived.daysUntilRenewal,30);assert.equal(r.price,null);assert.equal(r.autoRenewDelivered,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('free no renew',()=>{const i=base();i.tier='free';assert.equal(checkAutoRenewConsent(i).decision,'free_no_auto_renew_logic_only');});
test('no explicit consent stops',()=>{const i=base();i.explicitConsent=false;assert.equal(checkAutoRenewConsent(i).reason,'auto_renew_requires_explicit_consent');});
test('stale version stops',()=>{const i=base();i.consentVersion='terms-v2';assert.equal(checkAutoRenewConsent(i).reason,'consent_version_stale_reconsent_required');});
test('withdrawn stops renewal',()=>{const i=base();i.consentWithdrawnAt=D(-1);const r=checkAutoRenewConsent(i);assert.equal(r.decision,'auto_renew_withdrawn_logic_only');assert.equal(r.derived.willRenew,false);});
test('past renewal stops',()=>{const i=base();i.renewalAt=D(-1);assert.equal(checkAutoRenewConsent(i).reason,'invalid_renewal_time');});
test('future consent stops',()=>{const i=base();i.consentAt=D(1);assert.equal(checkAutoRenewConsent(i).reason,'invalid_consent_time');});
test('placeholder version stops',()=>{const i=base();i.consentVersion='无';assert.equal(checkAutoRenewConsent(i).reason,'consent_version_required');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkAutoRenewConsent(i).reason,'platform_reserved_escalate');});
test('policy bans prechecked silent',()=>{assert.equal(validateAutoRenewConsentPolicy({precheckedAllowed:true}).ok,false);assert.equal(validateAutoRenewConsentPolicy({silentRenewalAllowed:true}).ok,false);assert.equal(validateAutoRenewConsentPolicy({reminderDaysBefore:0}).ok,false);assert.equal(validateAutoRenewConsentPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.token='x';const r=checkAutoRenewConsent(i);assert.equal(r.field,'token');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('reminder derived',()=>{const r=checkAutoRenewConsent(base());assert.equal(r.derived.reminderAt,D(27));});
