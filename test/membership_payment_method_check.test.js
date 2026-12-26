'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {validatePaymentMethodPolicy,checkPaymentMethod}=require('../scripts/membership_payment_method_check.js');
const D=(d)=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return {userId:'u1',tier:'entry',now:D(0),methods:[{label:'card visa',fingerprint:'fp-abc123',isDefault:true,expiresAt:D(365)}]};}
test('ready',()=>{const r=checkPaymentMethod(base());assert.equal(r.decision,'payment_method_ready_logic_only');});
test('free none needed',()=>{const i=base();i.tier='free';i.methods=[];assert.equal(checkPaymentMethod(i).decision,'free_no_payment_method_needed_logic_only');});
test('paid requires method',()=>{const i=base();i.methods=[];assert.equal(checkPaymentMethod(i).reason,'payment_method_required_for_paid');});
test('one default',()=>{const i=base();i.methods[0].isDefault=false;assert.equal(checkPaymentMethod(i).reason,'exactly_one_default_required');});
test('expired warns',()=>{const i=base();i.methods[0].expiresAt=D(-1);assert.equal(checkPaymentMethod(i).decision,'payment_method_default_expired_warn_logic_only');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkPaymentMethod(i).reason,'platform_reserved_escalate');});
test('honest flags',()=>{const r=checkPaymentMethod(base());assert.equal(r.price,null);assert.equal(r.sellable,0);assert.equal(r.paymentMethodDelivered,false);assert.equal(r.flipsTrueNumber,false);assert.equal(r.matrixSocial,'OFF_RESERVED');assert.equal(r.configIsDraft,true);});
test('policy bans and range',()=>{assert.equal(validatePaymentMethodPolicy({storeCardNumber:true}).ok,false);assert.equal(validatePaymentMethodPolicy({expiryWarnDays:-1}).ok,false);assert.equal(validatePaymentMethodPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkPaymentMethod(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('user required',()=>{const i=base();i.userId='';assert.equal(checkPaymentMethod(i).reason,'user_id_required');});
test('invalid now',()=>{const i=base();i.now='nope';assert.equal(checkPaymentMethod(i).reason,'invalid_now');});
test('policy invalid stops',()=>{const i=base();i.policy={storeCardNumber:true};assert.equal(checkPaymentMethod(i).reason,'policy_invalid');});
