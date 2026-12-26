'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateCertificateLimitPolicy,checkCertificateLimit}=require('../scripts/membership_certificate_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedCertificates:1};}
test('ready derived remaining',()=>{const r=checkCertificateLimit(base());assert.equal(r.derived.quota,10);assert.equal(r.derived.remaining,10-1);assert.equal(r.certificateLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedCertificates=0;assert.equal(checkCertificateLimit(i).derived.quota,1);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedCertificates=0;assert.equal(checkCertificateLimit(i).derived.quota,50);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedCertificates=0;assert.equal(checkCertificateLimit(i).derived.quota,200);});
test('at limit',()=>{const i=base();i.usedCertificates=10;const r=checkCertificateLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedCertificates=10+1;const r=checkCertificateLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedCertificates=-1;assert.equal(checkCertificateLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedCertificates=1.5;assert.equal(checkCertificateLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkCertificateLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkCertificateLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateCertificateLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkCertificateLimit(i).field,'secret');});
