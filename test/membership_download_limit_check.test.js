'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');

const{validateDownloadLimitPolicy,checkDownloadLimit}=require('../scripts/membership_download_limit_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return{userId:'u1',tier:'entry',now:D(0),usedToday:10,fileMb:50};}
test('ready derived remaining',()=>{const r=checkDownloadLimit(base());assert.equal(r.decision,'download_limit_ready_logic_only');assert.equal(r.derived.cap,50);assert.equal(r.derived.remainingAfter,39);assert.equal(r.price,null);assert.equal(r.sellable,0);assert.equal(r.downloadLimitDelivered,false);assert.equal(r.flipsTrueNumber,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('cap reached stops',()=>{const i=base();i.usedToday=50;assert.equal(checkDownloadLimit(i).reason,'download_daily_cap_reached');});
test('file too large stops',()=>{const i=base();i.fileMb=101;assert.equal(checkDownloadLimit(i).reason,'download_file_too_large_for_tier');});
test('free tier cap derived',()=>{const i=base();i.tier='free';i.usedToday=4;i.fileMb=5;assert.equal(checkDownloadLimit(i).derived.remainingAfter,0);});
test('advanced cap derived',()=>{const i=base();i.tier='advanced';assert.equal(checkDownloadLimit(i).derived.cap,1000);});
test('invalid tier stops',()=>{const i=base();i.tier='gold';assert.equal(checkDownloadLimit(i).reason,'tier_invalid');});
test('negative used stops',()=>{const i=base();i.usedToday=-1;assert.equal(checkDownloadLimit(i).reason,'used_today_invalid');});
test('custom caps',()=>{const i=base();i.policy={dailyCaps:[1,2,3,4]};i.usedToday=1;assert.equal(checkDownloadLimit(i).derived.cap,2);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkDownloadLimit(i).reason,'platform_reserved_escalate');});
test('policy bans unlimited free',()=>{assert.equal(validateDownloadLimitPolicy({unlimitedFreeAllowed:true}).ok,false);assert.equal(validateDownloadLimitPolicy({dailyCaps:[1]}).ok,false);assert.equal(validateDownloadLimitPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkDownloadLimit(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('reset derived next day',()=>{assert.equal(checkDownloadLimit(base()).derived.resetsAt,D(1));});
