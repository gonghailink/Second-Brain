'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validatePackingListLimitPolicy,checkPackingListLimit}=require('../scripts/membership_packing_list_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedPackingLists:1};}
test('ready derived remaining',()=>{const r=checkPackingListLimit(base());assert.equal(r.derived.quota,10);assert.equal(r.derived.remaining,10-1);assert.equal(r.packingListLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedPackingLists=0;assert.equal(checkPackingListLimit(i).derived.quota,2);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedPackingLists=0;assert.equal(checkPackingListLimit(i).derived.quota,50);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedPackingLists=0;assert.equal(checkPackingListLimit(i).derived.quota,200);});
test('at limit',()=>{const i=base();i.usedPackingLists=10;const r=checkPackingListLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedPackingLists=10+1;const r=checkPackingListLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedPackingLists=-1;assert.equal(checkPackingListLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedPackingLists=1.5;assert.equal(checkPackingListLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkPackingListLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkPackingListLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validatePackingListLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkPackingListLimit(i).field,'secret');});
