'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateWidgetSlotLimitPolicy,checkWidgetSlotLimit}=require('../scripts/membership_widget_slot_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedWidgetSlots:1};}
test('ready derived remaining',()=>{const r=checkWidgetSlotLimit(base());assert.equal(r.derived.quota,6);assert.equal(r.derived.remaining,6-1);assert.equal(r.widgetSlotLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedWidgetSlots=0;assert.equal(checkWidgetSlotLimit(i).derived.quota,2);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedWidgetSlots=0;assert.equal(checkWidgetSlotLimit(i).derived.quota,12);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedWidgetSlots=0;assert.equal(checkWidgetSlotLimit(i).derived.quota,24);});
test('at limit',()=>{const i=base();i.usedWidgetSlots=6;const r=checkWidgetSlotLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedWidgetSlots=6+1;const r=checkWidgetSlotLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedWidgetSlots=-1;assert.equal(checkWidgetSlotLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedWidgetSlots=1.5;assert.equal(checkWidgetSlotLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkWidgetSlotLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkWidgetSlotLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateWidgetSlotLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkWidgetSlotLimit(i).field,'secret');});
