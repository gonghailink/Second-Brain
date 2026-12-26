'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateSpreadsheetLimitPolicy,checkSpreadsheetLimit}=require('../scripts/membership_spreadsheet_limit_check.js');
function base(){return{userId:'u1',tier:'entry',usedSpreadsheets:1};}
test('ready derived remaining',()=>{const r=checkSpreadsheetLimit(base());assert.equal(r.derived.quota,200);assert.equal(r.derived.remaining,200-1);assert.equal(r.spreadsheetLimitDelivered,false);});
test('free quota',()=>{const i=base();i.tier='free';i.usedSpreadsheets=0;assert.equal(checkSpreadsheetLimit(i).derived.quota,20);});
test('medium quota',()=>{const i=base();i.tier='medium';i.usedSpreadsheets=0;assert.equal(checkSpreadsheetLimit(i).derived.quota,2000);});
test('advanced quota',()=>{const i=base();i.tier='advanced';i.usedSpreadsheets=0;assert.equal(checkSpreadsheetLimit(i).derived.quota,20000);});
test('at limit',()=>{const i=base();i.usedSpreadsheets=200;const r=checkSpreadsheetLimit(i);assert.equal(r.ok,true);assert.equal(r.derived.atLimit,true);});
test('over quota stops',()=>{const i=base();i.usedSpreadsheets=200+1;const r=checkSpreadsheetLimit(i);assert.equal(r.reason,'quota_exceeded');assert.equal(r.derived.overBy,1);});
test('negative stops',()=>{const i=base();i.usedSpreadsheets=-1;assert.equal(checkSpreadsheetLimit(i).reason,'used_count_invalid');});
test('float stops',()=>{const i=base();i.usedSpreadsheets=1.5;assert.equal(checkSpreadsheetLimit(i).ok,false);});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkSpreadsheetLimit(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkSpreadsheetLimit(i).reason,'platform_reserved_escalate');});
test('policy draft not promise',()=>{assert.equal(validateSpreadsheetLimitPolicy({quotaIsPromise:true}).ok,false);});
test('forbidden field',()=>{const i=base();i.secret='x';assert.equal(checkSpreadsheetLimit(i).field,'secret');});
