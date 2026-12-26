'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateBadgeDisplayPolicy:validate,checkBadgeDisplay:check}=require('../scripts/membership_badge_display_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const H='e'.repeat(64);
function base(){return {userId:'u1',tier:'medium',now:D(0),badgeIds:['a','b','c']};}
test('ready derived',()=>{const r=check(base());assert.equal(r.decision,'badge_display_ready_logic_only');assert.equal(r.derived.remaining,2);assert.equal(r.badgeDisplayDelivered,false);});
test('exceed stops',()=>{const i=base();i.badgeIds=['a','b','c','d','e','f'];assert.equal(check(i).reason,'badge_display_limit_exceeded');});
test('duplicate stops',()=>{const i=base();i.badgeIds=['a','a'];assert.equal(check(i).reason,'badge_ids_duplicate');});
test('free limit',()=>{const i=base();i.tier='free';i.badgeIds=['a'];assert.equal(check(i).derived.limit,1);});
test('empty ok',()=>{const i=base();i.badgeIds=[];assert.equal(check(i).derived.shown,0);});
test('non array stops',()=>{const i=base();i.badgeIds='a';assert.equal(check(i).reason,'badge_ids_invalid');});
test('custom limits',()=>{const i=base();i.policy={limits:[1,2,9,4]};assert.equal(check(i).derived.limit,9);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(check(i).reason,'platform_reserved_escalate');});
test('policy bans unlimited',()=>{assert.equal(validate({unlimitedBadgesAllowed:true}).ok,false);assert.equal(validate({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.token='ZZSECRETZZ';const x=check(i);assert.equal(x.field,'token');assert.equal(JSON.stringify(x).includes('ZZSECRETZZ'),false);});
test('advanced limit',()=>{const i=base();i.tier='advanced';i.badgeIds=['a','b','c','d','e','f','g','h','i','j'];assert.equal(check(i).derived.remaining,0);});
test('blank id stops',()=>{const i=base();i.badgeIds=[' '];assert.equal(check(i).reason,'badge_ids_invalid');});
