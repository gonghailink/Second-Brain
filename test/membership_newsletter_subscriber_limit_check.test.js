'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateNewsletterSubscriberLimitPolicy,checkNewsletterSubscriberLimit}=require('../scripts/membership_newsletter_subscriber_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedSubscribers:1};}
test('ready derived remaining',()=>{const r=checkNewsletterSubscriberLimit(base());assert.equal(r.derived.quota,100);assert.equal(r.derived.remaining,100-1);assert.equal(r.newsletterSubscriberLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedSubscribers=0;assert.equal(checkNewsletterSubscriberLimit(i).derived.quota,0);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedSubscribers=0;assert.equal(checkNewsletterSubscriberLimit(i).derived.quota,1000);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedSubscribers=0;assert.equal(checkNewsletterSubscriberLimit(i).derived.quota,10000);});
test('at limit',()=>{const i=base();i.usedSubscribers=100;const r=checkNewsletterSubscriberLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedSubscribers=100+1;const r=checkNewsletterSubscriberLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedSubscribers=-1;assert.equal(checkNewsletterSubscriberLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedSubscribers=1.5;assert.equal(checkNewsletterSubscriberLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkNewsletterSubscriberLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkNewsletterSubscriberLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateNewsletterSubscriberLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkNewsletterSubscriberLimit(i).field,'secret');});
