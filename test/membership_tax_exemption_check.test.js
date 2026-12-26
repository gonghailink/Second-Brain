'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateTaxExemptionPolicy:validate,checkTaxExemption:check}=require('../scripts/membership_tax_exemption_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const H='e'.repeat(64);
function base(){return {userId:'u1',tier:'entry',now:D(0),certificateHash:H,approverId:'admin1',expiresAt:D(365)};}
test('ready derived days',()=>{const i=base();const r=check(i);assert.equal(r.decision,'tax_exemption_ready_logic_only');assert.equal(r.derived.daysRemaining,365);assert.equal(r.taxExemptionDelivered,false);assert.equal(r.price,null);});
test('free stops',()=>{const i=base();const r=check(i);i.tier='free';assert.equal(check(i).reason,'tax_exemption_paid_only');});
test('self approve stops',()=>{const i=base();const r=check(i);i.approverId='u1';assert.equal(check(i).reason,'tax_self_approve_forbidden');});
test('expired stops',()=>{const i=base();const r=check(i);i.expiresAt=D(0);assert.equal(check(i).reason,'certificate_expired');});
test('too long stops',()=>{const i=base();const r=check(i);i.expiresAt=D(366);assert.equal(check(i).reason,'certificate_validity_too_long');});
test('missing hash stops',()=>{const i=base();const r=check(i);i.certificateHash='x';assert.equal(check(i).reason,'certificate_hash_required');});
test('advanced longer ok',()=>{const i=base();const r=check(i);i.tier='advanced';i.expiresAt=D(730);assert.equal(check(i).derived.maxValidDays,730);});
test('reserved escalates',()=>{const i=base();const r=check(i);i.feature='matrix_social';assert.equal(check(i).reason,'platform_reserved_escalate');});
test('policy bans self approve',()=>{const i=base();const r=check(i);assert.equal(validate({selfApproveAllowed:true}).ok,false);assert.equal(validate({maxValidDays:[0,1]}).ok,false);});
test('forbidden by name only',()=>{const i=base();const r=check(i);i.privateKey='ZZSECRETZZ';const x=check(i);assert.equal(x.field,'privateKey');assert.equal(JSON.stringify(x).includes('ZZSECRETZZ'),false);});
test('missing approver stops',()=>{const i=base();const r=check(i);i.approverId='';assert.equal(check(i).reason,'approver_required');});
test('custom validity',()=>{const i=base();const r=check(i);i.policy={maxValidDays:[0,400,365,730]};i.expiresAt=D(400);assert.equal(check(i).derived.daysRemaining,400);});
