'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const{validateAppealPolicy,checkSwitchAppeal}=require('../scripts/membership_switch_appeal_check.js');

const base=()=>({userId:'u1',caseId:'c1',tier:'entry',now:D(10),caseCells:['charts'],decidedAt:D(0),grounds:'switch was already paid and active',originalDecider:'a',reviewer:'b'});
test('pending review logic only',()=>{const r=checkSwitchAppeal(base());assert.equal(r.decision,'appeal_pending_review_logic_only');assert.equal(r.price,null);assert.equal(r.switchAppealDelivered,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('upheld named',()=>{const i=base();i.outcome='upheld';assert.equal(checkSwitchAppeal(i).decision,'appeal_upheld_logic_only');});
test('overturned with compensation review',()=>{const i=base();i.outcome='overturned';i.compensationReviewOpened=true;assert.equal(checkSwitchAppeal(i).decision,'appeal_overturned_logic_only');});
test('overturned without compensation review stops',()=>{const i=base();i.outcome='overturned';assert.equal(checkSwitchAppeal(i).reason,'overturn_requires_compensation_review');});
test('window expired named',()=>{const i=base();i.now=D(40);assert.equal(checkSwitchAppeal(i).decision,'appeal_window_expired_logic_only');});
test('same reviewer stops',()=>{const i=base();i.reviewer='a';assert.equal(checkSwitchAppeal(i).reason,'appeal_reviewer_must_be_independent');});
test('placeholder grounds stops',()=>{const i=base();i.grounds='无';assert.equal(checkSwitchAppeal(i).reason,'appeal_grounds_must_be_real_text');});
test('invalid outcome stops',()=>{const i=base();i.outcome='maybe';assert.equal(checkSwitchAppeal(i).reason,'invalid_appeal_outcome');});
test('future decision stops',()=>{const i=base();i.decidedAt=D(20);assert.equal(checkSwitchAppeal(i).reason,'invalid_decided_at');});
test('reserved escalates',()=>{const i=base();i.caseCells=['matrix_social'];assert.equal(checkSwitchAppeal(i).reason,'platform_reserved_escalate');});
test('policy bans fee and same reviewer',()=>{assert.equal(validateAppealPolicy({appealFeeCharged:true}).ok,false);assert.equal(validateAppealPolicy({windowDays:1}).ok,false);assert.equal(validateAppealPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.token='x';const r=checkSwitchAppeal(i);assert.equal(r.field,'token');assert.equal(JSON.stringify(r).includes('"x"'),false);});
