'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateVideoClipLimitPolicy,checkVideoClipLimit}=require('../scripts/membership_video_clip_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedVideoClips:1};}
test('ready derived remaining',()=>{const r=checkVideoClipLimit(base());assert.equal(r.derived.quota,100);assert.equal(r.derived.remaining,100-1);assert.equal(r.videoClipLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedVideoClips=0;assert.equal(checkVideoClipLimit(i).derived.quota,10);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedVideoClips=0;assert.equal(checkVideoClipLimit(i).derived.quota,1000);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedVideoClips=0;assert.equal(checkVideoClipLimit(i).derived.quota,10000);});
test('at limit',()=>{const i=base();i.usedVideoClips=100;const r=checkVideoClipLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedVideoClips=100+1;const r=checkVideoClipLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedVideoClips=-1;assert.equal(checkVideoClipLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedVideoClips=1.5;assert.equal(checkVideoClipLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkVideoClipLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkVideoClipLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateVideoClipLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkVideoClipLimit(i).field,'secret');});
