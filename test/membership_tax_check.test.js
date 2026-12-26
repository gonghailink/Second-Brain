'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {validateTaxPolicy,checkTax}=require('../scripts/membership_tax_check.js');
const D=(d)=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return {userId:'u1',tier:'entry',now:D(0),amountCents:1500,rateBps:1000,jurisdiction:'US-CA',shownToUser:true};}
test('tax derived',()=>{const r=checkTax(base());assert.equal(r.derived.taxCents,150);assert.equal(r.derived.totalCents,1650);});
test('free no tax',()=>{const i=base();i.tier='free';i.amountCents=0;assert.equal(checkTax(i).decision,'free_no_tax_logic_only');});
test('hidden tax stops',()=>{const i=base();i.shownToUser=false;assert.equal(checkTax(i).reason,'tax_must_be_shown_before_payment');});
test('rate range',()=>{const i=base();i.rateBps=9999;assert.equal(checkTax(i).reason,'rate_out_of_range');});
test('jurisdiction required',()=>{const i=base();i.jurisdiction='无';assert.equal(checkTax(i).reason,'jurisdiction_required');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkTax(i).reason,'platform_reserved_escalate');});
test('honest flags',()=>{const r=checkTax(base());assert.equal(r.price,null);assert.equal(r.sellable,0);assert.equal(r.taxDelivered,false);assert.equal(r.flipsTrueNumber,false);assert.equal(r.matrixSocial,'OFF_RESERVED');assert.equal(r.configIsDraft,true);});
test('policy bans and range',()=>{assert.equal(validateTaxPolicy({taxOnFree:true}).ok,false);assert.equal(validateTaxPolicy({maxRateBps:-1}).ok,false);assert.equal(validateTaxPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkTax(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('user required',()=>{const i=base();i.userId='';assert.equal(checkTax(i).reason,'user_id_required');});
test('invalid now',()=>{const i=base();i.now='nope';assert.equal(checkTax(i).reason,'invalid_now');});
test('policy invalid stops',()=>{const i=base();i.policy={taxOnFree:true};assert.equal(checkTax(i).reason,'policy_invalid');});
