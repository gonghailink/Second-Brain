'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateBulkOperationPolicy:validate,checkBulkOperation:check}=require('../scripts/membership_bulk_operation_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const H='e'.repeat(64);
function base(){return {userId:'u1',tier:'entry',now:D(0),itemCount:250,operation:'tag'};}
test('ready derived batches',()=>{const i=base();const r=check(i);assert.equal(r.decision,'bulk_operation_ready_logic_only');assert.equal(r.derived.batchesNeeded,3);assert.equal(r.derived.batchLimit,100);assert.equal(r.bulkOperationDelivered,false);});
test('delete needs confirm',()=>{const i=base();const r=check(i);i.operation='delete';assert.equal(check(i).reason,'bulk_irreversible_confirm_required');});
test('delete confirmed ok',()=>{const i=base();const r=check(i);i.operation='delete';i.confirmed=true;assert.equal(check(i).derived.irreversible,true);});
test('bad operation stops',()=>{const i=base();const r=check(i);i.operation='wipe';assert.equal(check(i).reason,'bulk_operation_not_allowed');});
test('free batch derived',()=>{const i=base();const r=check(i);i.tier='free';i.itemCount=10;assert.equal(check(i).derived.batchesNeeded,1);});
test('zero items stops',()=>{const i=base();const r=check(i);i.itemCount=0;assert.equal(check(i).reason,'item_count_invalid');});
test('custom batch',()=>{const i=base();const r=check(i);i.policy={batchLimits:[10,1000,500,2000]};assert.equal(check(i).derived.batchesNeeded,1);});
test('reserved escalates',()=>{const i=base();const r=check(i);i.feature='matrix_social';assert.equal(check(i).reason,'platform_reserved_escalate');});
test('policy bans unlimited',()=>{const i=base();const r=check(i);assert.equal(validate({unlimitedBulkAllowed:true}).ok,false);assert.equal(validate({irreversibleWithoutConfirmAllowed:true}).ok,false);});
test('forbidden by name only',()=>{const i=base();const r=check(i);i.sessionId='ZZSECRETZZ';const x=check(i);assert.equal(x.field,'sessionId');assert.equal(JSON.stringify(x).includes('ZZSECRETZZ'),false);});
test('advanced batch',()=>{const i=base();const r=check(i);i.tier='advanced';i.itemCount=2001;assert.equal(check(i).derived.batchesNeeded,2);});
test('bool count stops',()=>{const i=base();const r=check(i);i.itemCount=true;assert.equal(check(i).reason,'item_count_invalid');});
