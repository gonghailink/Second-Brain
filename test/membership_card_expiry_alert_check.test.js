'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateCardExpiryAlertPolicy:validate,checkCardExpiryAlert:check}=require('../scripts/membership_card_expiry_alert_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const H='e'.repeat(64);
function base(){return {userId:'u1',tier:'entry',now:D(0),cardHash:H,last4:'4242',expiryMonth:'2027-01',leadDays:30};}
test('ready derived',()=>{const i=base();const r=check(i);assert.equal(r.decision,'card_expiry_alert_ready_logic_only');assert.equal(r.derived.last4,'4242');assert.ok(r.derived.daysToExpiry>30);assert.equal(r.cardExpiryAlertDelivered,false);});
test('free stops',()=>{const i=base();const r=check(i);i.tier='free';assert.equal(check(i).reason,'card_alert_paid_only');});
test('bad last4 stops',()=>{const i=base();const r=check(i);i.last4='42';assert.equal(check(i).reason,'last4_invalid');});
test('expired stops',()=>{const i=base();const r=check(i);i.expiryMonth='2026-11';assert.equal(check(i).reason,'card_already_expired');});
test('lead stops',()=>{const i=base();const r=check(i);i.leadDays=31;assert.equal(check(i).reason,'card_alert_lead_exceeded');});
test('missing hash stops',()=>{const i=base();const r=check(i);i.cardHash='x';assert.equal(check(i).reason,'card_hash_required');});
test('advanced lead ok',()=>{const i=base();const r=check(i);i.tier='advanced';i.leadDays=60;assert.equal(check(i).ok,true);});
test('reserved escalates',()=>{const i=base();const r=check(i);i.feature='matrix_social';assert.equal(check(i).reason,'platform_reserved_escalate');});
test('policy bans full card',()=>{const i=base();const r=check(i);assert.equal(validate({fullCardStorageAllowed:true}).ok,false);assert.equal(validate({maxLeadDays:[0,1]}).ok,false);});
test('forbidden card number',()=>{const i=base();const r=check(i);i.cardNumber='ZZSECRETZZ';const x=check(i);assert.equal(x.field,'cardNumber');assert.equal(JSON.stringify(x).includes('ZZSECRETZZ'),false);});
test('bad month stops',()=>{const i=base();const r=check(i);i.expiryMonth='2027/01';assert.equal(check(i).reason,'expiry_month_invalid');});
test('alert before expiry',()=>{const i=base();const r=check(i);assert.ok(Date.parse(r.derived.alertAt)<Date.parse('2027-02-01T00:00:00Z'));});
