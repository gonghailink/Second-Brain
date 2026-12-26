'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');

const{validateUploadLimitPolicy,checkUploadLimit}=require('../scripts/membership_upload_limit_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const H='a'.repeat(64);
function base(){return{userId:'u1',tier:'entry',now:D(0),fileType:'document',fileMb:100,usedMbToday:100,contentHash:H};}
test('ready derived remaining',()=>{const r=checkUploadLimit(base());assert.equal(r.decision,'upload_limit_ready_logic_only');assert.equal(r.derived.remainingAfterMb,300);assert.equal(r.derived.scanRequired,true);assert.equal(r.price,null);assert.equal(r.uploadLimitDelivered,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('cap exceeded stops',()=>{const i=base();i.fileMb=401;assert.equal(checkUploadLimit(i).reason,'upload_daily_cap_exceeded');});
test('executable type stops',()=>{const i=base();i.fileType='executable';assert.equal(checkUploadLimit(i).reason,'upload_type_not_allowed');});
test('free cap derived',()=>{const i=base();i.tier='free';i.fileMb=10;i.usedMbToday=0;assert.equal(checkUploadLimit(i).derived.capMb,20);});
test('missing hash stops',()=>{const i=base();i.contentHash='x';assert.equal(checkUploadLimit(i).reason,'content_hash_required');});
test('invalid tier stops',()=>{const i=base();i.tier='gold';assert.equal(checkUploadLimit(i).reason,'tier_invalid');});
test('negative used stops',()=>{const i=base();i.usedMbToday=-1;assert.equal(checkUploadLimit(i).reason,'used_mb_invalid');});
test('custom caps',()=>{const i=base();i.policy={dailyMbCaps:[1,1000,2,3]};assert.equal(checkUploadLimit(i).derived.capMb,1000);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkUploadLimit(i).reason,'platform_reserved_escalate');});
test('policy bans executable',()=>{assert.equal(validateUploadLimitPolicy({executableUploadAllowed:true}).ok,false);assert.equal(validateUploadLimitPolicy({dailyMbCaps:[1]}).ok,false);assert.equal(validateUploadLimitPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkUploadLimit(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('exact remaining ok',()=>{const i=base();i.fileMb=400;assert.equal(checkUploadLimit(i).derived.remainingAfterMb,0);});
