'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateSearchResultLimitPolicy:validate,checkSearchResultLimit:check}=require('../scripts/membership_search_result_limit_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const H='e'.repeat(64);
function base(){return {userId:'u1',tier:'medium',now:D(0),requestedCount:250,pageSize:50};}
test('ready derived',()=>{const r=check(base());assert.equal(r.decision,'search_results_ready_logic_only');assert.equal(r.derived.pages,5);assert.equal(r.searchResultLimitDelivered,false);});
test('exceed stops',()=>{const i=base();i.requestedCount=501;assert.equal(check(i).reason,'search_result_limit_exceeded');});
test('ceil pages',()=>{const i=base();i.requestedCount=251;assert.equal(check(i).derived.pages,6);});
test('free limit',()=>{const i=base();i.tier='free';i.requestedCount=20;assert.equal(check(i).derived.limit,20);});
test('zero requested stops',()=>{const i=base();i.requestedCount=0;assert.equal(check(i).reason,'requested_count_invalid');});
test('zero page stops',()=>{const i=base();i.pageSize=0;assert.equal(check(i).reason,'page_size_invalid');});
test('custom limits',()=>{const i=base();i.policy={limits:[1,2,9999,4]};i.requestedCount=9000;assert.equal(check(i).derived.limit,9999);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(check(i).reason,'platform_reserved_escalate');});
test('policy bans unlimited',()=>{assert.equal(validate({unlimitedResultsAllowed:true}).ok,false);assert.equal(validate({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.apiKey='ZZSECRETZZ';const x=check(i);assert.equal(x.field,'apiKey');assert.equal(JSON.stringify(x).includes('ZZSECRETZZ'),false);});
test('advanced limit',()=>{const i=base();i.tier='advanced';i.requestedCount=2000;assert.equal(check(i).derived.limit,2000);});
test('bool stops',()=>{const i=base();i.requestedCount=true;assert.equal(check(i).reason,'requested_count_invalid');});
