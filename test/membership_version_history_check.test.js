'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateVersionHistoryPolicy,checkVersionHistory}=require('../scripts/membership_version_history_check.js');
function base(){return{userId:'u1',tier:'entry',versionAgesDays:[1,30,31],targetAgeDays:30};}
test('ready derived counts',()=>{const r=checkVersionHistory(base());assert.equal(r.decision,'version_restore_ready_logic_only');assert.equal(r.derived.restorable,2);assert.equal(r.derived.expired,1);assert.equal(r.derived.keepsCurrentCopy,true);assert.equal(r.versionHistoryDelivered,false);});
test('expired target stops',()=>{const i=base();i.targetAgeDays=31;assert.equal(checkVersionHistory(i).reason,'version_expired');});
test('free seven days',()=>{const i=base();i.tier='free';i.targetAgeDays=7;assert.equal(checkVersionHistory(i).ok,true);i.targetAgeDays=8;assert.equal(checkVersionHistory(i).ok,false);});
test('advanced year',()=>{const i=base();i.tier='advanced';i.targetAgeDays=365;assert.equal(checkVersionHistory(i).ok,true);});
test('medium ninety',()=>{const i=base();i.tier='medium';assert.equal(checkVersionHistory(i).derived.retentionDays,90);});
test('empty versions ok counts zero',()=>{const i=base();i.versionAgesDays=[];i.targetAgeDays=0;const r=checkVersionHistory(i);assert.equal(r.derived.restorable,0);assert.equal(r.derived.expired,0);});
test('negative age stops',()=>{const i=base();i.versionAgesDays=[-1];assert.equal(checkVersionHistory(i).reason,'version_ages_invalid');});
test('non array stops',()=>{const i=base();i.versionAgesDays=3;assert.equal(checkVersionHistory(i).ok,false);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkVersionHistory(i).reason,'platform_reserved_escalate');});
test('policy bans unlimited overwrite',()=>{assert.equal(validateVersionHistoryPolicy({unlimitedRetention:true}).ok,false);assert.equal(validateVersionHistoryPolicy({restoreOverwritesCurrent:true}).ok,false);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkVersionHistory(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('tier invalid stops',()=>{const i=base();i.tier='vip';assert.equal(checkVersionHistory(i).reason,'tier_invalid');});
