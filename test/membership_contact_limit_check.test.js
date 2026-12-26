'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateContactLimitPolicy,checkContactLimit}=require('../scripts/membership_contact_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedContacts:1};}
test('ready derived remaining',()=>{const r=checkContactLimit(base());assert.equal(r.derived.quota,500);assert.equal(r.derived.remaining,500-1);assert.equal(r.contactLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedContacts=0;assert.equal(checkContactLimit(i).derived.quota,50);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedContacts=0;assert.equal(checkContactLimit(i).derived.quota,5000);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedContacts=0;assert.equal(checkContactLimit(i).derived.quota,50000);});
test('at limit',()=>{const i=base();i.usedContacts=500;const r=checkContactLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedContacts=500+1;const r=checkContactLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedContacts=-1;assert.equal(checkContactLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedContacts=1.5;assert.equal(checkContactLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkContactLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkContactLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateContactLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkContactLimit(i).field,'secret');});
