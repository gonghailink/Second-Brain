'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateShoppingListLimitPolicy,checkShoppingListLimit}=require('../scripts/membership_shopping_list_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedShoppingLists:1};}
test('ready derived remaining',()=>{const r=checkShoppingListLimit(base());assert.equal(r.derived.quota,20);assert.equal(r.derived.remaining,20-1);assert.equal(r.shoppingListLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedShoppingLists=0;assert.equal(checkShoppingListLimit(i).derived.quota,3);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedShoppingLists=0;assert.equal(checkShoppingListLimit(i).derived.quota,100);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedShoppingLists=0;assert.equal(checkShoppingListLimit(i).derived.quota,500);});
test('at limit',()=>{const i=base();i.usedShoppingLists=20;const r=checkShoppingListLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedShoppingLists=20+1;const r=checkShoppingListLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedShoppingLists=-1;assert.equal(checkShoppingListLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedShoppingLists=1.5;assert.equal(checkShoppingListLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkShoppingListLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkShoppingListLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateShoppingListLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkShoppingListLimit(i).field,'secret');});
