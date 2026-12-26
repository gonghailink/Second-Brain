'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateTagLimitPolicy:validate,checkTagLimit:check}=require('../scripts/membership_tag_limit_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const H='e'.repeat(64);
function base(){return {userId:'u1',tier:'medium',now:D(0),usedTags:450,newTags:50,tagsOnNote:20};}
test('ready derived',()=>{const i=base();const r=check(i);assert.equal(r.decision,'tag_add_ready_logic_only');assert.equal(r.derived.remainingAfter,0);assert.equal(r.derived.perNoteLimit,20);assert.equal(r.tagLimitDelivered,false);});
test('exceed stops',()=>{const i=base();const r=check(i);i.newTags=51;assert.equal(check(i).reason,'tag_limit_exceeded');});
test('per note stops',()=>{const i=base();const r=check(i);i.tagsOnNote=21;assert.equal(check(i).reason,'per_note_tag_limit_exceeded');});
test('free limit derived',()=>{const i=base();const r=check(i);i.tier='free';i.usedTags=0;i.newTags=20;i.tagsOnNote=5;assert.equal(check(i).derived.limit,20);});
test('negative new stops',()=>{const i=base();const r=check(i);i.newTags=-1;assert.equal(check(i).reason,'new_tags_invalid');});
test('zero new ok',()=>{const i=base();const r=check(i);i.newTags=0;assert.equal(check(i).ok,true);});
test('custom limits',()=>{const i=base();const r=check(i);i.policy={limits:[1,2,600,4]};assert.equal(check(i).derived.limit,600);});
test('reserved escalates',()=>{const i=base();const r=check(i);i.feature='matrix_social';assert.equal(check(i).reason,'platform_reserved_escalate');});
test('policy bans unlimited',()=>{const i=base();const r=check(i);assert.equal(validate({unlimitedTagsAllowed:true}).ok,false);assert.equal(validate({perNote:[1]}).ok,false);});
test('forbidden by name only',()=>{const i=base();const r=check(i);i.password='ZZSECRETZZ';const x=check(i);assert.equal(x.field,'password');assert.equal(JSON.stringify(x).includes('ZZSECRETZZ'),false);});
test('advanced per note',()=>{const i=base();const r=check(i);i.tier='advanced';i.usedTags=0;i.newTags=0;i.tagsOnNote=50;assert.equal(check(i).derived.perNoteLimit,50);});
test('bool tags stops',()=>{const i=base();const r=check(i);i.tagsOnNote=true;assert.equal(check(i).reason,'tags_on_note_invalid');});
