'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const{validateConsentPolicy,checkConsentReceipt}=require('../scripts/membership_consent_receipt_check.js');

const base=()=>({userId:'u1',tier:'free',now:D(10),policyVersion:'consent v3',capturedAt:D(0),purposes:[{purpose:'service operation',granted:true,essential:true},{purpose:'marketing email',granted:false}]});
test('receipt recorded logic only',()=>{const r=checkConsentReceipt(base());assert.equal(r.decision,'consent_receipt_recorded_logic_only');assert.equal(r.derived.granted,1);assert.equal(r.derived.denied,1);assert.equal(r.price,null);assert.equal(r.consentReceiptDelivered,false);});
test('withdrawal propagated',()=>{const i=base();i.withdrawnAt=D(5);i.withdrawalPropagated=true;assert.equal(checkConsentReceipt(i).decision,'consent_withdrawn_propagated_logic_only');});
test('withdrawal not propagated stops',()=>{const i=base();i.withdrawnAt=D(5);assert.equal(checkConsentReceipt(i).reason,'withdrawal_must_propagate');});
test('essential denied stops',()=>{const i=base();i.purposes[0].granted=false;assert.equal(checkConsentReceipt(i).reason,'essential_purpose_cannot_be_denied_here');});
test('duplicate purpose stops',()=>{const i=base();i.purposes.push({purpose:'marketing email',granted:true});assert.equal(checkConsentReceipt(i).reason,'consent_purpose_unique_real_required');});
test('non boolean granted stops',()=>{const i=base();i.purposes[1].granted='yes';assert.equal(checkConsentReceipt(i).reason,'consent_granted_must_be_boolean');});
test('no version stops',()=>{const i=base();i.policyVersion='无';assert.equal(checkConsentReceipt(i).reason,'consent_policy_version_required');});
test('empty purposes stops',()=>{const i=base();i.purposes=[];assert.equal(checkConsentReceipt(i).reason,'consent_purposes_required');});
test('future captured stops',()=>{const i=base();i.capturedAt=D(20);assert.equal(checkConsentReceipt(i).reason,'invalid_consent_captured_at');});
test('reserved escalates',()=>{const i=base();i.features=['matrix_social'];assert.equal(checkConsentReceipt(i).reason,'platform_reserved_escalate');});
test('policy bans bundled consent',()=>{assert.equal(validateConsentPolicy({bundledConsentAllowed:true}).ok,false);assert.equal(validateConsentPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.purposes[0].secret='x';const r=checkConsentReceipt(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
