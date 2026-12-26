'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateMapPinLimitPolicy,checkMapPinLimit}=require('../scripts/membership_map_pin_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedMapPins:1};}
test('ready derived remaining',()=>{const r=checkMapPinLimit(base());assert.equal(r.derived.quota,100);assert.equal(r.derived.remaining,100-1);assert.equal(r.mapPinLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedMapPins=0;assert.equal(checkMapPinLimit(i).derived.quota,10);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedMapPins=0;assert.equal(checkMapPinLimit(i).derived.quota,1000);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedMapPins=0;assert.equal(checkMapPinLimit(i).derived.quota,10000);});
test('at limit',()=>{const i=base();i.usedMapPins=100;const r=checkMapPinLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedMapPins=100+1;const r=checkMapPinLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedMapPins=-1;assert.equal(checkMapPinLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedMapPins=1.5;assert.equal(checkMapPinLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkMapPinLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkMapPinLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateMapPinLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkMapPinLimit(i).field,'secret');});
