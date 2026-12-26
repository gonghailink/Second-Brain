'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateVideoUploadLimitPolicy,checkVideoUploadLimit}=require('../scripts/membership_video_upload_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedVideoUploads:1};}
test('ready derived remaining',()=>{const r=checkVideoUploadLimit(base());assert.equal(r.derived.quota,50);assert.equal(r.derived.remaining,50-1);assert.equal(r.videoUploadLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedVideoUploads=0;assert.equal(checkVideoUploadLimit(i).derived.quota,5);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedVideoUploads=0;assert.equal(checkVideoUploadLimit(i).derived.quota,500);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedVideoUploads=0;assert.equal(checkVideoUploadLimit(i).derived.quota,5000);});
test('at limit',()=>{const i=base();i.usedVideoUploads=50;const r=checkVideoUploadLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedVideoUploads=50+1;const r=checkVideoUploadLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedVideoUploads=-1;assert.equal(checkVideoUploadLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedVideoUploads=1.5;assert.equal(checkVideoUploadLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkVideoUploadLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkVideoUploadLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateVideoUploadLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkVideoUploadLimit(i).field,'secret');});
