'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateWhiteboardLimitPolicy,checkWhiteboardLimit}=require('../scripts/membership_whiteboard_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedCount:1};}
test('ready derived remaining',()=>{const r=checkWhiteboardLimit(base());assert.equal(r.derived.quota,20);assert.equal(r.derived.remaining,20-1);assert.equal(r.whiteboardLimitDelivered,false);assert.equal(r.price,null);assert.equal(r.sellable,0);});
test('free quota',()=>{const i=base();i.tier='free';i.usedCount=0;assert.equal(checkWhiteboardLimit(i).derived.quota,3);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedCount=0;assert.equal(checkWhiteboardLimit(i).derived.quota,100);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedCount=0;assert.equal(checkWhiteboardLimit(i).derived.quota,500);});
test('at limit',()=>{const i=base();i.usedCount=20;const r=checkWhiteboardLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedCount=20+1;const r=checkWhiteboardLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedCount=-1;assert.equal(checkWhiteboardLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedCount=1.5;assert.equal(checkWhiteboardLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkWhiteboardLimit(i).reason,'tier_invalid');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkWhiteboardLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateWhiteboardLimitPolicy({quotaIsPromise:true}).ok,false);assert.equal(validateWhiteboardLimitPolicy({reservedMayReadOn:true}).ok,false);});
test('forbidden field nested',()=>{const i=base();i.meta={secret:'x'};const r=checkWhiteboardLimit(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
