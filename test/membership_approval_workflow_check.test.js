'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateApprovalWorkflowPolicy,checkApprovalWorkflow}=require('../scripts/membership_approval_workflow_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return{userId:'u1',tier:'medium',now:D(0),action:'delete-workspace',approvals:['u2','u3'],submittedAt:D(-1)};}
test('passed derived',()=>{const r=checkApprovalWorkflow(base());assert.equal(r.decision,'approval_passed_logic_only');assert.equal(r.derived.remaining,0);assert.equal(r.price,null);assert.equal(r.approvalWorkflowDelivered,false);});
test('pending derived',()=>{const i=base();i.approvals=['u2'];const r=checkApprovalWorkflow(i);assert.equal(r.decision,'approval_pending_logic_only');assert.equal(r.derived.remaining,1);});
test('self approval stops',()=>{const i=base();i.approvals=['u1','u2'];assert.equal(checkApprovalWorkflow(i).reason,'approval_no_self_approval');});
test('duplicate stops',()=>{const i=base();i.approvals=['u2','u2'];assert.equal(checkApprovalWorkflow(i).reason,'approvals_duplicated');});
test('timeout stops',()=>{const i=base();i.submittedAt=D(-8);assert.equal(checkApprovalWorkflow(i).reason,'approval_timed_out');});
test('future submit stops',()=>{const i=base();i.submittedAt=D(1);assert.equal(checkApprovalWorkflow(i).reason,'submitted_at_invalid');});
test('placeholder action stops',()=>{const i=base();i.action='无';assert.equal(checkApprovalWorkflow(i).reason,'action_required');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkApprovalWorkflow(i).reason,'platform_reserved_escalate');});
test('policy bans self single',()=>{assert.equal(validateApprovalWorkflowPolicy({selfApprovalAllowed:true}).ok,false);assert.equal(validateApprovalWorkflowPolicy({singleApproverAllowed:true}).ok,false);assert.equal(validateApprovalWorkflowPolicy({timeoutDays:0}).ok,false);assert.equal(validateApprovalWorkflowPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.token='x';const r=checkApprovalWorkflow(i);assert.equal(r.field,'token');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('zero approvals pending',()=>{const i=base();i.approvals=[];assert.equal(checkApprovalWorkflow(i).derived.remaining,2);});
test('age derived',()=>{assert.equal(checkApprovalWorkflow(base()).derived.ageDays,1);});
