'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateJournalEntryLimitPolicy,checkJournalEntryLimit}=require('../scripts/membership_journal_entry_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedJournalEntries:1};}
test('ready derived remaining',()=>{const r=checkJournalEntryLimit(base());assert.equal(r.derived.quota,1000);assert.equal(r.derived.remaining,1000-1);assert.equal(r.journalEntryLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedJournalEntries=0;assert.equal(checkJournalEntryLimit(i).derived.quota,100);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedJournalEntries=0;assert.equal(checkJournalEntryLimit(i).derived.quota,10000);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedJournalEntries=0;assert.equal(checkJournalEntryLimit(i).derived.quota,100000);});
test('at limit',()=>{const i=base();i.usedJournalEntries=1000;const r=checkJournalEntryLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedJournalEntries=1000+1;const r=checkJournalEntryLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedJournalEntries=-1;assert.equal(checkJournalEntryLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedJournalEntries=1.5;assert.equal(checkJournalEntryLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkJournalEntryLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkJournalEntryLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateJournalEntryLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkJournalEntryLimit(i).field,'secret');});
