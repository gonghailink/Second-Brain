'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const{validateReopenPolicy,checkCaseReopen}=require('../scripts/membership_switch_case_reopen_check.js');

const base=()=>({userId:'u1',caseId:'c1',tier:'entry',now:D(30),caseCells:['charts'],archived:true,closedAt:D(0),reason:'new vendor evidence arrived',requestedBy:'a',approvedBy:'b',archiveEvidenceHashes:['a'.repeat(64)],newEvidenceHashes:['b'.repeat(64)],priorReopens:0});
test('reopen allowed logic only',()=>{const r=checkCaseReopen(base());assert.equal(r.decision,'case_reopen_allowed_logic_only');assert.equal(r.derived.reopenNumber,1);assert.equal(r.price,null);assert.equal(r.sellable,0);assert.equal(r.switchCaseReopenDelivered,false);assert.equal(r.flipsTrueNumber,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('not archived named',()=>{const i=base();i.archived=false;assert.equal(checkCaseReopen(i).decision,'not_archived_no_reopen_logic_only');});
test('old evidence stops',()=>{const i=base();i.newEvidenceHashes=['a'.repeat(64)];assert.equal(checkCaseReopen(i).reason,'evidence_not_new');});
test('no new evidence stops',()=>{const i=base();i.newEvidenceHashes=[];assert.equal(checkCaseReopen(i).reason,'new_evidence_required');});
test('self approve stops',()=>{const i=base();i.approvedBy='a';assert.equal(checkCaseReopen(i).reason,'reopen_requires_two_people');});
test('placeholder reason stops',()=>{const i=base();i.reason='无';assert.equal(checkCaseReopen(i).reason,'reopen_reason_must_be_real_text');});
test('limit reached stops',()=>{const i=base();i.priorReopens=3;assert.equal(checkCaseReopen(i).reason,'reopen_limit_reached');});
test('duplicate hash stops',()=>{const i=base();i.newEvidenceHashes=['b'.repeat(64),'b'.repeat(64)];assert.equal(checkCaseReopen(i).reason,'evidence_hash_duplicated');});
test('bad hash stops',()=>{const i=base();i.newEvidenceHashes=['xyz'];assert.equal(checkCaseReopen(i).reason,'evidence_hash_must_be_64hex');});
test('reserved escalates',()=>{const i=base();i.caseCells=['matrix_social'];assert.equal(checkCaseReopen(i).reason,'platform_reserved_escalate');});
test('policy bans no-evidence reopen',()=>{assert.equal(validateReopenPolicy({reopenWithoutNewEvidence:true}).ok,false);assert.equal(validateReopenPolicy({maxReopens:99}).ok,false);assert.equal(validateReopenPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkCaseReopen(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
