'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateScreenSharePolicy,checkScreenShare}=require('../scripts/membership_screen_share_check.js');
function base(){return{userId:'u1',tier:'entry',usedMinutes:1};}
test('ready derived remaining',()=>{const r=checkScreenShare(base());assert.equal(r.derived.quota,60);assert.equal(r.derived.remaining,60-1);assert.equal(r.screenShareDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedMinutes=0;assert.equal(checkScreenShare(i).derived.quota,0);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedMinutes=0;assert.equal(checkScreenShare(i).derived.quota,600);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedMinutes=0;assert.equal(checkScreenShare(i).derived.quota,6000);});
test('at limit',()=>{const i=base();i.usedMinutes=60;const r=checkScreenShare(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedMinutes=60+1;const r=checkScreenShare(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedMinutes=-1;assert.equal(checkScreenShare(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedMinutes=1.5;assert.equal(checkScreenShare(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkScreenShare(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkScreenShare(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateScreenSharePolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkScreenShare(i).field,'secret');});
