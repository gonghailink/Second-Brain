'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const{validateDeletionPolicy,checkAccountDeletion}=require('../scripts/membership_account_deletion_check.js');

const base=()=>({userId:'u1',tier:'entry',now:D(10),exportOffered:true,requestedAt:D(0)});
test('in grace logic only',()=>{const r=checkAccountDeletion(base());assert.equal(r.decision,'deletion_in_grace_logic_only');assert.equal(r.derived.daysLeft,20);assert.equal(r.price,null);assert.equal(r.accountDeletionDelivered,false);});
test('ready after grace',()=>{const i=base();i.now=D(40);assert.equal(checkAccountDeletion(i).decision,'deletion_ready_logic_only');});
test('cancel in grace',()=>{const i=base();i.cancelledAt=D(5);assert.equal(checkAccountDeletion(i).decision,'deletion_cancelled_in_grace_logic_only');});
test('cancel too late stops',()=>{const i=base();i.now=D(40);i.cancelledAt=D(35);assert.equal(checkAccountDeletion(i).reason,'deletion_cancel_too_late');});
test('no export offer stops',()=>{const i=base();i.exportOffered=false;assert.equal(checkAccountDeletion(i).reason,'deletion_requires_export_offer');});
test('legal hold stops',()=>{const i=base();i.legalHold=true;assert.equal(checkAccountDeletion(i).reason,'legal_hold_blocks_deletion');});
test('debt blocks named',()=>{const i=base();i.outstandingDebtCents=500;const r=checkAccountDeletion(i);assert.equal(r.decision,'deletion_blocked_logic_only');assert.deepEqual(r.derived.blockers,['outstanding_debt']);});
test('group ownership blocks',()=>{const i=base();i.ownsGroup=true;assert.deepEqual(checkAccountDeletion(i).derived.blockers,['group_ownership']);});
test('future request stops',()=>{const i=base();i.requestedAt=D(20);assert.equal(checkAccountDeletion(i).reason,'invalid_deletion_requested_at');});
test('reserved escalates',()=>{const i=base();i.features=['matrix_social'];assert.equal(checkAccountDeletion(i).reason,'platform_reserved_escalate');});
test('policy bans immediate delete',()=>{assert.equal(validateDeletionPolicy({immediateDeleteAllowed:true}).ok,false);assert.equal(validateDeletionPolicy({graceDays:1}).ok,false);});
test('forbidden by name only',()=>{const i=base();i.password='x';const r=checkAccountDeletion(i);assert.equal(r.field,'password');assert.equal(JSON.stringify(r).includes('"x"'),false);});
