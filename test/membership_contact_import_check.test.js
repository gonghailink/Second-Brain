'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateContactImportPolicy:validate,checkContactImport:check}=require('../scripts/membership_contact_import_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const H='e'.repeat(64);
function base(){return {userId:'u1',tier:'medium',now:D(0),consent:true,contactCount:1000,fileHash:H};}
test('ready derived',()=>{const i=base();const r=check(i);assert.equal(r.decision,'contact_import_ready_logic_only');assert.equal(r.derived.remainingAfter,0);assert.equal(r.contactImportDelivered,false);});
test('free stops',()=>{const i=base();const r=check(i);i.tier='free';assert.equal(check(i).reason,'contact_import_paid_only');});
test('no consent stops',()=>{const i=base();const r=check(i);i.consent=false;assert.equal(check(i).reason,'contact_consent_required');});
test('exceed stops',()=>{const i=base();const r=check(i);i.contactCount=1001;assert.equal(check(i).reason,'contact_import_limit_exceeded');});
test('entry limit derived',()=>{const i=base();const r=check(i);i.tier='entry';i.contactCount=100;assert.equal(check(i).derived.limit,100);});
test('missing hash stops',()=>{const i=base();const r=check(i);i.fileHash='x';assert.equal(check(i).reason,'file_hash_required');});
test('custom limits',()=>{const i=base();const r=check(i);i.policy={limits:[0,100,2000,5000]};assert.equal(check(i).derived.limit,2000);});
test('reserved escalates',()=>{const i=base();const r=check(i);i.feature='matrix_social';assert.equal(check(i).reason,'platform_reserved_escalate');});
test('policy bans no consent',()=>{const i=base();const r=check(i);assert.equal(validate({importWithoutConsentAllowed:true}).ok,false);assert.equal(validate({freeContactImportAllowed:true}).ok,false);});
test('forbidden by name only',()=>{const i=base();const r=check(i);i.credential='ZZSECRETZZ';const x=check(i);assert.equal(x.field,'credential');assert.equal(JSON.stringify(x).includes('ZZSECRETZZ'),false);});
test('advanced limit',()=>{const i=base();const r=check(i);i.tier='advanced';i.contactCount=5000;assert.equal(check(i).derived.limit,5000);});
test('zero count stops',()=>{const i=base();const r=check(i);i.contactCount=0;assert.equal(check(i).reason,'contact_count_invalid');});
