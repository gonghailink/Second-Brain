'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateCustomTitlePolicy:validate,checkCustomTitle:check}=require('../scripts/membership_custom_title_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const H='e'.repeat(64);
function base(){return {userId:'u1',tier:'medium',now:D(0),title:'数据炼金师'};}
test('ready derived',()=>{const r=check(base());assert.equal(r.decision,'custom_title_ready_logic_only');assert.equal(r.derived.length,5);assert.equal(r.customTitleDelivered,false);});
test('free stops',()=>{const i=base();i.tier='free';assert.equal(check(i).reason,'tier_not_entitled');});
test('too long stops',()=>{const i=base();i.title='一二三四五六七八九十甲乙丙丁戊己庚辛壬癸子';assert.equal(check(i).reason,'title_too_long');});
test('official stops',()=>{const i=base();i.title='官方认证师';assert.equal(check(i).reason,'official_impersonation_forbidden');});
test('placeholder stops',()=>{const i=base();i.title='todo';assert.equal(check(i).reason,'title_text_required');});
test('entry max',()=>{const i=base();i.tier='entry';assert.equal(check(i).derived.maxLength,12);});
test('custom limits',()=>{const i=base();i.policy={limits:[0,2,99,4]};assert.equal(check(i).derived.maxLength,99);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(check(i).reason,'platform_reserved_escalate');});
test('policy bans unlimited',()=>{assert.equal(validate({unlimitedTitleLengthAllowed:true}).ok,false);assert.equal(validate({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='ZZSECRETZZ';const x=check(i);assert.equal(x.field,'secret');assert.equal(JSON.stringify(x).includes('ZZSECRETZZ'),false);});
test('advanced max',()=>{const i=base();i.tier='advanced';assert.equal(check(i).derived.maxLength,30);});
test('bad tier stops',()=>{const i=base();i.tier='vip';assert.equal(check(i).reason,'tier_invalid');});
