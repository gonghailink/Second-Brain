'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateEmailTemplateLimitPolicy,checkEmailTemplateLimit}=require('../scripts/membership_email_template_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedEmailTemplates:1};}
test('ready derived remaining',()=>{const r=checkEmailTemplateLimit(base());assert.equal(r.derived.quota,20);assert.equal(r.derived.remaining,20-1);assert.equal(r.emailTemplateLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedEmailTemplates=0;assert.equal(checkEmailTemplateLimit(i).derived.quota,3);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedEmailTemplates=0;assert.equal(checkEmailTemplateLimit(i).derived.quota,100);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedEmailTemplates=0;assert.equal(checkEmailTemplateLimit(i).derived.quota,500);});
test('at limit',()=>{const i=base();i.usedEmailTemplates=20;const r=checkEmailTemplateLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedEmailTemplates=20+1;const r=checkEmailTemplateLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedEmailTemplates=-1;assert.equal(checkEmailTemplateLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedEmailTemplates=1.5;assert.equal(checkEmailTemplateLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkEmailTemplateLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkEmailTemplateLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateEmailTemplateLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkEmailTemplateLimit(i).field,'secret');});
