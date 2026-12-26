'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateNoteLimitPolicy:validate,checkNoteLimit:check}=require('../scripts/membership_note_limit_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const H='e'.repeat(64);
function base(){return {userId:'u1',tier:'entry',now:D(0),usedCount:499,noteSizeMb:5};}
test('ready derived',()=>{const i=base();const r=check(i);assert.equal(r.decision,'note_create_ready_logic_only');assert.equal(r.derived.remainingAfter,0);assert.equal(r.derived.maxNoteSizeMb,5);assert.equal(r.price,null);assert.equal(r.noteLimitDelivered,false);});
test('limit reached stops',()=>{const i=base();const r=check(i);i.usedCount=500;assert.equal(check(i).reason,'note_limit_reached');});
test('oversize stops',()=>{const i=base();const r=check(i);i.noteSizeMb=5.1;assert.equal(check(i).reason,'note_size_exceeded');});
test('free size derived',()=>{const i=base();const r=check(i);i.tier='free';i.usedCount=0;i.noteSizeMb=1;assert.equal(check(i).derived.maxNoteSizeMb,1);});
test('zero size stops',()=>{const i=base();const r=check(i);i.noteSizeMb=0;assert.equal(check(i).reason,'note_size_invalid');});
test('negative used stops',()=>{const i=base();const r=check(i);i.usedCount=-1;assert.equal(check(i).reason,'used_count_invalid');});
test('custom limits',()=>{const i=base();const r=check(i);i.policy={limits:[1,600,3,4]};assert.equal(check(i).derived.limit,600);});
test('reserved escalates',()=>{const i=base();const r=check(i);i.feature='matrix_social';assert.equal(check(i).reason,'platform_reserved_escalate');});
test('policy bans unlimited',()=>{const i=base();const r=check(i);assert.equal(validate({unlimitedNotesAllowed:true}).ok,false);assert.equal(validate({noteSizeMb:[1,2]}).ok,false);assert.equal(validate({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();const r=check(i);i.token='ZZSECRETZZ';const x=check(i);assert.equal(x.field,'token');assert.equal(JSON.stringify(x).includes('ZZSECRETZZ'),false);});
test('advanced limit',()=>{const i=base();const r=check(i);i.tier='advanced';i.usedCount=0;i.noteSizeMb=50;assert.equal(check(i).derived.limit,10000);});
test('usage rate derived',()=>{const i=base();const r=check(i);i.usedCount=249;assert.equal(check(i).derived.usageRate,50);});
