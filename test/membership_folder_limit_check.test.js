'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateFolderLimitPolicy:validate,checkFolderLimit:check}=require('../scripts/membership_folder_limit_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const H='e'.repeat(64);
function base(){return {userId:'u1',tier:'entry',now:D(0),usedFolders:90,addFolders:10,depth:3};}
test('ready derived',()=>{const i=base();const r=check(i);assert.equal(r.decision,'folder_create_ready_logic_only');assert.equal(r.derived.remainingAfter,0);assert.equal(r.derived.maxDepth,3);assert.equal(r.folderLimitDelivered,false);});
test('exceed stops',()=>{const i=base();const r=check(i);i.addFolders=11;assert.equal(check(i).reason,'folder_limit_exceeded');});
test('depth stops',()=>{const i=base();const r=check(i);i.depth=4;assert.equal(check(i).reason,'folder_depth_exceeded');});
test('free depth derived',()=>{const i=base();const r=check(i);i.tier='free';i.usedFolders=0;i.addFolders=10;i.depth=2;assert.equal(check(i).derived.maxDepth,2);});
test('zero add stops',()=>{const i=base();const r=check(i);i.addFolders=0;assert.equal(check(i).reason,'add_folders_invalid');});
test('depth zero stops',()=>{const i=base();const r=check(i);i.depth=0;assert.equal(check(i).reason,'depth_invalid');});
test('custom depth',()=>{const i=base();const r=check(i);i.policy={maxDepth:[1,9,3,4]};i.depth=9;assert.equal(check(i).derived.maxDepth,9);});
test('reserved escalates',()=>{const i=base();const r=check(i);i.feature='matrix_social';assert.equal(check(i).reason,'platform_reserved_escalate');});
test('policy bans unlimited',()=>{const i=base();const r=check(i);assert.equal(validate({unlimitedFoldersAllowed:true}).ok,false);assert.equal(validate({limits:'x'}).ok,false);});
test('forbidden by name only',()=>{const i=base();const r=check(i);i.apiKey='ZZSECRETZZ';const x=check(i);assert.equal(x.field,'apiKey');assert.equal(JSON.stringify(x).includes('ZZSECRETZZ'),false);});
test('advanced limit',()=>{const i=base();const r=check(i);i.tier='advanced';i.usedFolders=0;i.addFolders=1;i.depth=8;assert.equal(check(i).derived.limit,2000);});
test('negative used stops',()=>{const i=base();const r=check(i);i.usedFolders=-1;assert.equal(check(i).reason,'used_folders_invalid');});
