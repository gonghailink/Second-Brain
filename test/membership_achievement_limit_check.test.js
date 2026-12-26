'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateAchievementLimitPolicy,checkAchievementLimit}=require('../scripts/membership_achievement_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedAchievements:1};}
test('ready derived remaining',()=>{const r=checkAchievementLimit(base());assert.equal(r.derived.quota,200);assert.equal(r.derived.remaining,200-1);assert.equal(r.achievementLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedAchievements=0;assert.equal(checkAchievementLimit(i).derived.quota,20);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedAchievements=0;assert.equal(checkAchievementLimit(i).derived.quota,2000);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedAchievements=0;assert.equal(checkAchievementLimit(i).derived.quota,20000);});
test('at limit',()=>{const i=base();i.usedAchievements=200;const r=checkAchievementLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedAchievements=200+1;const r=checkAchievementLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedAchievements=-1;assert.equal(checkAchievementLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedAchievements=1.5;assert.equal(checkAchievementLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkAchievementLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkAchievementLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateAchievementLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkAchievementLimit(i).field,'secret');});
