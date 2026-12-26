'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const{validateRootCausePolicy,checkRootCause}=require('../scripts/membership_switch_root_cause_check.js');

const base=()=>({userId:'u1',caseId:'c1',tier:'entry',now:D(10),caseCells:['charts'],category:'config',symptom:'charts switch stayed off',rootCause:'tier mapping table missing entry row',whyChain:['mapping lookup returned empty','new tier added without mapping row','no mapping completeness gate existed'],evidenceHashes:['a'.repeat(64)],owner:'ops-1'});
test('root cause recorded logic only',()=>{const r=checkRootCause(base());assert.equal(r.decision,'root_cause_recorded_logic_only');assert.equal(r.derived.whyDepth,3);assert.equal(r.price,null);assert.equal(r.switchRootCauseDelivered,false);});
test('symptom as cause stops',()=>{const i=base();i.rootCause=i.symptom;assert.equal(checkRootCause(i).reason,'root_cause_must_differ_from_symptom');});
test('shallow why stops',()=>{const i=base();i.whyChain=['only one why here'];assert.equal(checkRootCause(i).reason,'why_chain_too_shallow');});
test('duplicate why stops',()=>{const i=base();i.whyChain=['same why text here','same why text here','third why text here'];assert.equal(checkRootCause(i).reason,'why_chain_duplicated');});
test('bad category stops',()=>{const i=base();i.category='magic';assert.equal(checkRootCause(i).reason,'invalid_root_cause_category');});
test('no evidence stops',()=>{const i=base();i.evidenceHashes=[];assert.equal(checkRootCause(i).reason,'evidence_hashes_required_64hex');});
test('no owner stops',()=>{const i=base();delete i.owner;assert.equal(checkRootCause(i).reason,'root_cause_owner_required');});
test('placeholder cause stops',()=>{const i=base();i.rootCause='未知';assert.equal(checkRootCause(i).reason,'symptom_and_root_cause_must_be_real_text');});
test('deeper why counted',()=>{const i=base();i.whyChain.push('gate added after incident review');assert.equal(checkRootCause(i).derived.whyDepth,4);});
test('reserved escalates',()=>{const i=base();i.caseCells=['matrix_social'];assert.equal(checkRootCause(i).reason,'platform_reserved_escalate');});
test('policy bans symptom cause',()=>{assert.equal(validateRootCausePolicy({symptomAsCauseAllowed:true}).ok,false);assert.equal(validateRootCausePolicy({minWhyDepth:99}).ok,false);});
test('forbidden by name only',()=>{const i=base();i.password='x';const r=checkRootCause(i);assert.equal(r.field,'password');assert.equal(JSON.stringify(r).includes('"x"'),false);});
