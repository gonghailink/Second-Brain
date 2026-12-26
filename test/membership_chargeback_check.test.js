'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {validateChargebackPolicy,checkChargeback}=require('../scripts/membership_chargeback_check.js');
const D=(d)=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return {userId:'u1',tier:'entry',now:D(1),amountCents:1500,caseId:'CB-2026-1',openedAt:D(0),evidenceSubmitted:true};}
test('under review',()=>{const r=checkChargeback(base());assert.equal(r.decision,'chargeback_under_review_logic_only');});
test('won restore',()=>{const i=base();i.resolution='won';assert.equal(checkChargeback(i).decision,'chargeback_won_restore_logic_only');});
test('lost downgrade retained',()=>{const i=base();i.resolution='lost';const r=checkChargeback(i);assert.equal(r.dataRetained,true);});
test('evidence required',()=>{const i=base();i.evidenceSubmitted=false;assert.equal(checkChargeback(i).reason,'chargeback_evidence_required');});
test('window expired',()=>{const i=base();i.now=D(20);assert.equal(checkChargeback(i).decision,'chargeback_evidence_window_expired_logic_only');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkChargeback(i).reason,'platform_reserved_escalate');});
test('honest flags',()=>{const r=checkChargeback(base());assert.equal(r.price,null);assert.equal(r.sellable,0);assert.equal(r.chargebackDelivered,false);assert.equal(r.flipsTrueNumber,false);assert.equal(r.matrixSocial,'OFF_RESERVED');assert.equal(r.configIsDraft,true);});
test('policy bans and range',()=>{assert.equal(validateChargebackPolicy({autoBanOnFirst:true}).ok,false);assert.equal(validateChargebackPolicy({evidenceDays:-1}).ok,false);assert.equal(validateChargebackPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkChargeback(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('user required',()=>{const i=base();i.userId='';assert.equal(checkChargeback(i).reason,'user_id_required');});
test('invalid now',()=>{const i=base();i.now='nope';assert.equal(checkChargeback(i).reason,'invalid_now');});
test('policy invalid stops',()=>{const i=base();i.policy={autoBanOnFirst:true};assert.equal(checkChargeback(i).reason,'policy_invalid');});
