'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {validateWinbackPolicy,checkWinback}=require('../scripts/membership_winback_check.js');
const D=(d)=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return {userId:'u1',tier:'free',now:D(0),previouslyPaid:true,contactsSent:0};}
test('contact allowed',()=>{assert.equal(checkWinback(base()).decision,'winback_contact_allowed_logic_only');});
test('opted out never',()=>{const i=base();i.optedOut=true;assert.equal(checkWinback(i).decision,'winback_opted_out_never_contact_logic_only');});
test('only expired paid',()=>{const i=base();i.previouslyPaid=false;assert.equal(checkWinback(i).reason,'winback_only_expired_paid_now_free');});
test('cap reached',()=>{const i=base();i.contactsSent=2;assert.equal(checkWinback(i).decision,'winback_contact_cap_reached_logic_only');});
test('returned confirmed',()=>{const i=base();i.returnPaymentConfirmed=true;assert.equal(checkWinback(i).decision,'winback_returned_payment_confirmed_logic_only');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkWinback(i).reason,'platform_reserved_escalate');});
test('honest flags',()=>{const r=checkWinback(base());assert.equal(r.price,null);assert.equal(r.sellable,0);assert.equal(r.winbackDelivered,false);assert.equal(r.flipsTrueNumber,false);assert.equal(r.matrixSocial,'OFF_RESERVED');assert.equal(r.configIsDraft,true);});
test('policy bans and range',()=>{assert.equal(validateWinbackPolicy({darkPattern:true}).ok,false);assert.equal(validateWinbackPolicy({maxContacts:-1}).ok,false);assert.equal(validateWinbackPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkWinback(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('user required',()=>{const i=base();i.userId='';assert.equal(checkWinback(i).reason,'user_id_required');});
test('invalid now',()=>{const i=base();i.now='nope';assert.equal(checkWinback(i).reason,'invalid_now');});
test('policy invalid stops',()=>{const i=base();i.policy={darkPattern:true};assert.equal(checkWinback(i).reason,'policy_invalid');});
