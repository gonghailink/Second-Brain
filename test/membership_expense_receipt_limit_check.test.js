'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateExpenseReceiptLimitPolicy,checkExpenseReceiptLimit}=require('../scripts/membership_expense_receipt_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedReceipts:1};}
test('ready derived remaining',()=>{const r=checkExpenseReceiptLimit(base());assert.equal(r.derived.quota,100);assert.equal(r.derived.remaining,100-1);assert.equal(r.expenseReceiptLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedReceipts=0;assert.equal(checkExpenseReceiptLimit(i).derived.quota,10);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedReceipts=0;assert.equal(checkExpenseReceiptLimit(i).derived.quota,1000);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedReceipts=0;assert.equal(checkExpenseReceiptLimit(i).derived.quota,10000);});
test('at limit',()=>{const i=base();i.usedReceipts=100;const r=checkExpenseReceiptLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedReceipts=100+1;const r=checkExpenseReceiptLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedReceipts=-1;assert.equal(checkExpenseReceiptLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedReceipts=1.5;assert.equal(checkExpenseReceiptLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkExpenseReceiptLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkExpenseReceiptLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateExpenseReceiptLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkExpenseReceiptLimit(i).field,'secret');});
