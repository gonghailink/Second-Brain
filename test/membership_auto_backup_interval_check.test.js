'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateAutoBackupIntervalPolicy,checkAutoBackupInterval}=require('../scripts/membership_auto_backup_interval_check.js');
function base(){return{userId:'u1',tier:'entry',requestedHours:1};}
test('ready derived remaining',()=>{const r=checkAutoBackupInterval(base());assert.equal(r.derived.quota,30);assert.equal(r.derived.remaining,30-1);assert.equal(r.autoBackupIntervalDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.requestedHours=0;assert.equal(checkAutoBackupInterval(i).derived.quota,4);});
test('medium quota',()=>{const i=base();i.tier='medium';i.requestedHours=0;assert.equal(checkAutoBackupInterval(i).derived.quota,120);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.requestedHours=0;assert.equal(checkAutoBackupInterval(i).derived.quota,720);});
test('at limit',()=>{const i=base();i.requestedHours=30;const r=checkAutoBackupInterval(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.requestedHours=30+1;const r=checkAutoBackupInterval(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.requestedHours=-1;assert.equal(checkAutoBackupInterval(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.requestedHours=1.5;assert.equal(checkAutoBackupInterval(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkAutoBackupInterval(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkAutoBackupInterval(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateAutoBackupIntervalPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkAutoBackupInterval(i).field,'secret');});
