'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateProjectLimitPolicy,checkProjectLimit}=require('../scripts/membership_project_limit_check.js');
function base(){return{userId:'u1',tier:'entry',active:19,archived:50};}
test('ready archived not counted',()=>{const r=checkProjectLimit(base());assert.equal(r.decision,'project_create_ready_logic_only');assert.equal(r.derived.remaining,1);assert.equal(r.derived.archived,50);assert.equal(r.price,null);assert.equal(r.projectLimitDelivered,false);assert.equal(r.flipsTrueNumber,false);});
test('at limit stops',()=>{const i=base();i.active=20;assert.equal(checkProjectLimit(i).reason,'project_limit_reached');});
test('free three',()=>{const i=base();i.tier='free';i.active=2;assert.equal(checkProjectLimit(i).derived.limit,3);});
test('advanced five hundred',()=>{const i=base();i.tier='advanced';i.active=0;assert.equal(checkProjectLimit(i).derived.limit,500);});
test('medium hundred',()=>{const i=base();i.tier='medium';i.active=99;assert.equal(checkProjectLimit(i).derived.remaining,1);});
test('negative active stops',()=>{const i=base();i.active=-1;assert.equal(checkProjectLimit(i).ok,false);});
test('negative archived stops',()=>{const i=base();i.archived=-1;assert.equal(checkProjectLimit(i).ok,false);});
test('archived optional',()=>{const i=base();delete i.archived;assert.equal(checkProjectLimit(i).derived.archived,0);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkProjectLimit(i).reason,'platform_reserved_escalate');});
test('policy bans unlimited and archived count',()=>{assert.equal(validateProjectLimitPolicy({unlimitedAllowed:true}).ok,false);assert.equal(validateProjectLimitPolicy({archivedCounts:true}).ok,false);assert.equal(validateProjectLimitPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.token='x';const r=checkProjectLimit(i);assert.equal(r.field,'token');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('tier invalid stops',()=>{const i=base();i.tier='vip';assert.equal(checkProjectLimit(i).reason,'tier_invalid');});
