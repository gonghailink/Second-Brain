'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const{validatePreventionPolicy,checkPreventionActions}=require('../scripts/membership_switch_prevention_action_check.js');

const base=()=>({userId:'u1',caseId:'c1',tier:'entry',now:D(10),caseCells:['charts'],actions:[{id:'a1',title:'add mapping completeness gate',owner:'ops-1',dueAt:D(5),completedAt:D(4),evidenceHash:'a'.repeat(64)},{id:'a2',title:'add tier launch checklist',owner:'ops-2',dueAt:D(20)}]});
test('in progress logic only',()=>{const r=checkPreventionActions(base());assert.equal(r.decision,'prevention_in_progress_logic_only');assert.equal(r.derived.completionPct,50);assert.equal(r.price,null);assert.equal(r.switchPreventionDelivered,false);});
test('all done named',()=>{const i=base();i.actions[1].completedAt=D(9);i.actions[1].evidenceHash='b'.repeat(64);assert.equal(checkPreventionActions(i).decision,'prevention_all_done_logic_only');});
test('overdue named',()=>{const i=base();i.actions[1].dueAt=D(5);const r=checkPreventionActions(i);assert.equal(r.decision,'prevention_overdue_logic_only');assert.deepEqual(r.derived.overdue,['a2']);});
test('close with open stops',()=>{const i=base();i.requestClose=true;assert.equal(checkPreventionActions(i).reason,'cannot_close_with_open_prevention_actions');});
test('done without evidence stops',()=>{const i=base();delete i.actions[0].evidenceHash;assert.equal(checkPreventionActions(i).reason,'completed_action_requires_evidence_hash');});
test('no owner stops',()=>{const i=base();delete i.actions[0].owner;assert.equal(checkPreventionActions(i).reason,'prevention_action_requires_title_and_owner');});
test('duplicate id stops',()=>{const i=base();i.actions[1].id='a1';assert.equal(checkPreventionActions(i).reason,'prevention_action_id_unique_required');});
test('empty actions stops',()=>{const i=base();i.actions=[];assert.equal(checkPreventionActions(i).reason,'prevention_actions_required');});
test('future completion stops',()=>{const i=base();i.actions[0].completedAt=D(20);assert.equal(checkPreventionActions(i).reason,'invalid_prevention_completed_at');});
test('reserved escalates',()=>{const i=base();i.caseCells=['matrix_social'];assert.equal(checkPreventionActions(i).reason,'platform_reserved_escalate');});
test('policy bans close with open',()=>{assert.equal(validatePreventionPolicy({closeWithOpenActions:true}).ok,false);assert.equal(validatePreventionPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.actions[0].secret='x';const r=checkPreventionActions(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
