'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateFileSizeLimitPolicy,checkFileSizeLimit}=require('../scripts/membership_file_size_limit_check.js');
function base(){return{userId:'u1',tier:'entry',fileType:'document',sizeMb:80};}
test('ready derived headroom',()=>{const r=checkFileSizeLimit(base());assert.equal(r.decision,'file_upload_ready_logic_only');assert.equal(r.derived.headroomMb,20);assert.equal(r.price,null);assert.equal(r.fileSizeLimitDelivered,false);});
test('too large stops derived over',()=>{const i=base();i.sizeMb=101;const r=checkFileSizeLimit(i);assert.equal(r.reason,'file_too_large');assert.equal(r.derived.overMb,1);});
test('exactly limit ok',()=>{const i=base();i.sizeMb=100;assert.equal(checkFileSizeLimit(i).ok,true);});
test('free ten mb',()=>{const i=base();i.tier='free';i.sizeMb=11;assert.equal(checkFileSizeLimit(i).ok,false);});
test('advanced two gb',()=>{const i=base();i.tier='advanced';i.sizeMb=2048;assert.equal(checkFileSizeLimit(i).ok,true);});
test('executable type stops',()=>{const i=base();i.fileType='executable';assert.equal(checkFileSizeLimit(i).reason,'file_type_not_allowed');});
test('zero size stops',()=>{const i=base();i.sizeMb=0;assert.equal(checkFileSizeLimit(i).reason,'size_must_be_positive');});
test('medium five hundred',()=>{const i=base();i.tier='medium';i.sizeMb=500;assert.equal(checkFileSizeLimit(i).derived.limitMb,500);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkFileSizeLimit(i).reason,'platform_reserved_escalate');});
test('policy bans unlimited executable',()=>{assert.equal(validateFileSizeLimitPolicy({unlimitedAllowed:true}).ok,false);assert.equal(validateFileSizeLimitPolicy({executableAllowed:true}).ok,false);});
test('forbidden by name only',()=>{const i=base();i.password='x';const r=checkFileSizeLimit(i);assert.equal(r.field,'password');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('tier invalid stops',()=>{const i=base();i.tier='vip';assert.equal(checkFileSizeLimit(i).reason,'tier_invalid');});
