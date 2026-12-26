'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');

const{validateSpamFilterPolicy,checkSpamFilter}=require('../scripts/membership_spam_filter_check.js');
function base(){return{userId:'u1',tier:'entry',scanned:1000,flagged:100,falsePositives:5};}
test('ready derived rates quarantine',()=>{const r=checkSpamFilter(base());assert.equal(r.decision,'spam_filter_ready_logic_only');assert.equal(r.derived.spamRatePercent,10);assert.equal(r.derived.falsePositivePercent,0.5);assert.equal(r.derived.quarantined,95);assert.equal(r.derived.deleted,0);assert.equal(r.price,null);assert.equal(r.spamFilterDelivered,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('fp too high stops',()=>{const i=base();i.falsePositives=50;assert.equal(checkSpamFilter(i).reason,'false_positive_rate_too_high');});
test('flagged over scanned stops',()=>{const i=base();i.flagged=1001;assert.equal(checkSpamFilter(i).reason,'flagged_over_scanned');});
test('fp over flagged stops',()=>{const i=base();i.falsePositives=101;assert.equal(checkSpamFilter(i).reason,'false_positives_over_flagged');});
test('zero scanned stops',()=>{const i=base();i.scanned=0;i.flagged=0;i.falsePositives=0;assert.equal(checkSpamFilter(i).reason,'scanned_must_be_positive');});
test('custom fp cap',()=>{const i=base();i.falsePositives=50;i.policy={maxFalsePositivePercent:10};assert.equal(checkSpamFilter(i).ok,true);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkSpamFilter(i).reason,'platform_reserved_escalate');});
test('policy bans delete no appeal',()=>{assert.equal(validateSpamFilterPolicy({autoDeleteAllowed:true}).ok,false);assert.equal(validateSpamFilterPolicy({senderBlacklistWithoutAppeal:true}).ok,false);assert.equal(validateSpamFilterPolicy({maxFalsePositivePercent:99}).ok,false);assert.equal(validateSpamFilterPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkSpamFilter(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('negative stops',()=>{const i=base();i.flagged=-1;assert.equal(checkSpamFilter(i).reason,'flagged_invalid');});
test('free tier filter too',()=>{const i=base();i.tier='free';assert.equal(checkSpamFilter(i).ok,true);});
test('no spam derived',()=>{const i=base();i.flagged=0;i.falsePositives=0;assert.equal(checkSpamFilter(i).derived.spamRatePercent,0);});
