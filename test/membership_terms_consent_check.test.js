'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {validateTermsConsentPolicy,checkTermsConsent}=require('../scripts/membership_terms_consent_check.js');
const D=(d)=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return {userId:'u1',tier:'free',now:D(0),termsVersion:'terms-2026-12',acceptedVersion:'terms-2026-12',explicitAccept:true};}
test('consent recorded',()=>{assert.equal(checkTermsConsent(base()).decision,'terms_consent_recorded_logic_only');});
test('prechecked stops',()=>{const i=base();i.prechecked=true;assert.equal(checkTermsConsent(i).reason,'consent_never_prechecked');});
test('pending',()=>{const i=base();i.acceptedVersion='old-terms';assert.equal(checkTermsConsent(i).decision,'terms_consent_pending_logic_only');});
test('notice period',()=>{const i=base();i.acceptedVersion='old-terms';i.materialChange=true;i.noticeAt=D(0);assert.equal(checkTermsConsent(i).decision,'terms_notice_period_logic_only');});
test('version required',()=>{const i=base();i.termsVersion='无';assert.equal(checkTermsConsent(i).reason,'terms_version_required');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkTermsConsent(i).reason,'platform_reserved_escalate');});
test('honest flags',()=>{const r=checkTermsConsent(base());assert.equal(r.price,null);assert.equal(r.sellable,0);assert.equal(r.termsConsentDelivered,false);assert.equal(r.flipsTrueNumber,false);assert.equal(r.matrixSocial,'OFF_RESERVED');assert.equal(r.configIsDraft,true);});
test('policy bans and range',()=>{assert.equal(validateTermsConsentPolicy({precheckedConsent:true}).ok,false);assert.equal(validateTermsConsentPolicy({noticeDays:-1}).ok,false);assert.equal(validateTermsConsentPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkTermsConsent(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('user required',()=>{const i=base();i.userId='';assert.equal(checkTermsConsent(i).reason,'user_id_required');});
test('invalid now',()=>{const i=base();i.now='nope';assert.equal(checkTermsConsent(i).reason,'invalid_now');});
test('policy invalid stops',()=>{const i=base();i.policy={precheckedConsent:true};assert.equal(checkTermsConsent(i).reason,'policy_invalid');});
