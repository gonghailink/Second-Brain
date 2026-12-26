'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateWarrantyRecordLimitPolicy,checkWarrantyRecordLimit}=require('../scripts/membership_warranty_record_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedWarrantyRecords:1};}
test('ready derived remaining',()=>{const r=checkWarrantyRecordLimit(base());assert.equal(r.derived.quota,100);assert.equal(r.derived.remaining,100-1);assert.equal(r.warrantyRecordLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedWarrantyRecords=0;assert.equal(checkWarrantyRecordLimit(i).derived.quota,10);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedWarrantyRecords=0;assert.equal(checkWarrantyRecordLimit(i).derived.quota,1000);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedWarrantyRecords=0;assert.equal(checkWarrantyRecordLimit(i).derived.quota,10000);});
test('at limit',()=>{const i=base();i.usedWarrantyRecords=100;const r=checkWarrantyRecordLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedWarrantyRecords=100+1;const r=checkWarrantyRecordLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedWarrantyRecords=-1;assert.equal(checkWarrantyRecordLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedWarrantyRecords=1.5;assert.equal(checkWarrantyRecordLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkWarrantyRecordLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkWarrantyRecordLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateWarrantyRecordLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkWarrantyRecordLimit(i).field,'secret');});
