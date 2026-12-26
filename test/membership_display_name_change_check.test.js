'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateDisplayNameChangePolicy,checkDisplayNameChange}=require('../scripts/membership_display_name_change_check.js');
function base(){return{userId:'u1',tier:'entry',newName:'new name',daysSinceLast:30};}
test('ready',()=>{const r=checkDisplayNameChange(base());assert.equal(r.derived.waitDays,0);assert.equal(r.displayNameChangeDelivered,false);});
test('cooldown',()=>{const i=base();i.daysSinceLast=10;const r=checkDisplayNameChange(i);assert.equal(r.reason,'display_name_cooldown');assert.equal(r.derived.waitDays,20);});
test('free ninety',()=>{const i=base();i.tier='free';i.daysSinceLast=89;assert.equal(checkDisplayNameChange(i).derived.waitDays,1);});
test('advanced one',()=>{const i=base();i.tier='advanced';i.daysSinceLast=1;assert.equal(checkDisplayNameChange(i).ok,true);});
test('medium seven',()=>{const i=base();i.tier='medium';i.daysSinceLast=7;assert.equal(checkDisplayNameChange(i).ok,true);});
test('name',()=>{const i=base();i.newName='无';assert.equal(checkDisplayNameChange(i).reason,'new_name_required');});
test('impersonate',()=>{const i=base();i.impersonatesPlatform=true;assert.equal(checkDisplayNameChange(i).ok,false);});
test('negative days',()=>{const i=base();i.daysSinceLast=-1;assert.equal(checkDisplayNameChange(i).ok,false);});
test('tier',()=>{const i=base();i.tier='vip';assert.equal(checkDisplayNameChange(i).ok,false);});
test('reserved',()=>{const i=base();i.feature='matrix_social';assert.equal(checkDisplayNameChange(i).reason,'platform_reserved_escalate');});
test('policy',()=>{assert.equal(validateDisplayNameChangePolicy({noCooldown:true}).ok,false);});
test('forbidden',()=>{const i=base();i.password='<redacted>';assert.equal(checkDisplayNameChange(i).field,'password');});
