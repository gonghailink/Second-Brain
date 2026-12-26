'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateMessageEditWindowPolicy,checkMessageEditWindow}=require('../scripts/membership_message_edit_window_check.js');
function base(){return{userId:'u1',tier:'entry',elapsedMinutes:1};}
test('ready derived remaining',()=>{const r=checkMessageEditWindow(base());assert.equal(r.derived.quota,15);assert.equal(r.derived.remaining,15-1);assert.equal(r.messageEditWindowDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.elapsedMinutes=0;assert.equal(checkMessageEditWindow(i).derived.quota,5);});
test('medium quota',()=>{const i=base();i.tier='medium';i.elapsedMinutes=0;assert.equal(checkMessageEditWindow(i).derived.quota,60);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.elapsedMinutes=0;assert.equal(checkMessageEditWindow(i).derived.quota,1440);});
test('at limit',()=>{const i=base();i.elapsedMinutes=15;const r=checkMessageEditWindow(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.elapsedMinutes=15+1;const r=checkMessageEditWindow(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.elapsedMinutes=-1;assert.equal(checkMessageEditWindow(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.elapsedMinutes=1.5;assert.equal(checkMessageEditWindow(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkMessageEditWindow(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkMessageEditWindow(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateMessageEditWindowPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkMessageEditWindow(i).field,'secret');});
