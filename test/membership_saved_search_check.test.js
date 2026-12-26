'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateSavedSearchPolicy:validate,checkSavedSearch:check}=require('../scripts/membership_saved_search_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const H='e'.repeat(64);
function base(){return {userId:'u1',tier:'medium',now:D(0),usedSearches:19,queryText:'stablecoin flows',notify:true};}
test('ready derived',()=>{const i=base();const r=check(i);assert.equal(r.decision,'saved_search_ready_logic_only');assert.equal(r.derived.remainingAfter,0);assert.equal(r.derived.notify,true);assert.equal(r.savedSearchDelivered,false);});
test('free stops',()=>{const i=base();const r=check(i);i.tier='free';i.usedSearches=0;i.notify=false;assert.equal(check(i).reason,'saved_search_paid_only');});
test('limit stops',()=>{const i=base();const r=check(i);i.usedSearches=20;assert.equal(check(i).reason,'saved_search_limit_reached');});
test('entry notify stops',()=>{const i=base();const r=check(i);i.tier='entry';i.usedSearches=0;assert.equal(check(i).reason,'saved_search_notify_medium_up');});
test('entry no notify ok',()=>{const i=base();const r=check(i);i.tier='entry';i.usedSearches=4;i.notify=false;assert.equal(check(i).derived.limit,5);});
test('placeholder query stops',()=>{const i=base();const r=check(i);i.queryText='todo';assert.equal(check(i).reason,'query_text_required');});
test('custom limits',()=>{const i=base();const r=check(i);i.policy={limits:[0,5,30,100]};assert.equal(check(i).derived.limit,30);});
test('reserved escalates',()=>{const i=base();const r=check(i);i.feature='matrix_social';assert.equal(check(i).reason,'platform_reserved_escalate');});
test('policy bans free',()=>{const i=base();const r=check(i);assert.equal(validate({freeSavedSearchAllowed:true}).ok,false);assert.equal(validate({limits:[0,5]}).ok,false);});
test('forbidden by name only',()=>{const i=base();const r=check(i);i.authorization='ZZSECRETZZ';const x=check(i);assert.equal(x.field,'authorization');assert.equal(JSON.stringify(x).includes('ZZSECRETZZ'),false);});
test('advanced limit',()=>{const i=base();const r=check(i);i.tier='advanced';i.usedSearches=99;assert.equal(check(i).derived.limit,100);});
test('negative used stops',()=>{const i=base();const r=check(i);i.usedSearches=-1;assert.equal(check(i).reason,'used_searches_invalid');});
