'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {validateDunningPolicy,checkDunning}=require('../scripts/membership_dunning_check.js');
const D=(d)=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return {userId:'u1',tier:'entry',now:D(0),attempts:1,noticeSent:true};}
test('retry scheduled',()=>{const r=checkDunning(base());assert.equal(r.decision,'dunning_retry_scheduled_logic_only');assert.equal(r.derived.retriesLeft,2);});
test('free no dunning',()=>{const i=base();i.tier='free';assert.equal(checkDunning(i).decision,'free_no_dunning_logic_only');});
test('recovered',()=>{const i=base();i.paymentRecovered=true;assert.equal(checkDunning(i).decision,'dunning_recovered_logic_only');});
test('exhausted downgrade data retained',()=>{const i=base();i.attempts=3;const r=checkDunning(i);assert.equal(r.decision,'dunning_exhausted_downgrade_free_data_retained_logic_only');assert.equal(r.dataRetained,true);});
test('notice required',()=>{const i=base();i.noticeSent=false;assert.equal(checkDunning(i).reason,'dunning_notice_required');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkDunning(i).reason,'platform_reserved_escalate');});
test('honest flags',()=>{const r=checkDunning(base());assert.equal(r.price,null);assert.equal(r.sellable,0);assert.equal(r.dunningDelivered,false);assert.equal(r.flipsTrueNumber,false);assert.equal(r.matrixSocial,'OFF_RESERVED');assert.equal(r.configIsDraft,true);});
test('policy bans and range',()=>{assert.equal(validateDunningPolicy({silentCancel:true}).ok,false);assert.equal(validateDunningPolicy({maxRetries:-1}).ok,false);assert.equal(validateDunningPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkDunning(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('user required',()=>{const i=base();i.userId='';assert.equal(checkDunning(i).reason,'user_id_required');});
test('invalid now',()=>{const i=base();i.now='nope';assert.equal(checkDunning(i).reason,'invalid_now');});
test('policy invalid stops',()=>{const i=base();i.policy={silentCancel:true};assert.equal(checkDunning(i).reason,'policy_invalid');});
