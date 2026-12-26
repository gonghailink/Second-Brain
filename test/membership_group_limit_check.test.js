'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');

const{validateGroupLimitPolicy,checkGroupLimit}=require('../scripts/membership_group_limit_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return{userId:'u1',tier:'advanced',now:D(0),groupName:'study group',existingGroups:3,memberCount:100};}
test('ready derived remaining',()=>{const r=checkGroupLimit(base());assert.equal(r.decision,'group_limit_ready_logic_only');assert.equal(r.derived.remainingAfter,6);assert.equal(r.derived.memberRemaining,400);assert.equal(r.price,null);assert.equal(r.groupLimitDelivered,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('entry tier stops',()=>{const i=base();i.tier='entry';assert.equal(checkGroupLimit(i).reason,'group_medium_tier_required');});
test('medium one group ok',()=>{const i=base();i.tier='medium';i.existingGroups=0;i.memberCount=50;assert.equal(checkGroupLimit(i).derived.remainingAfter,0);});
test('cap reached stops',()=>{const i=base();i.existingGroups=10;assert.equal(checkGroupLimit(i).reason,'group_cap_reached');});
test('member cap stops',()=>{const i=base();i.memberCount=501;assert.equal(checkGroupLimit(i).reason,'group_member_cap_exceeded');});
test('name required',()=>{const i=base();i.groupName='x';assert.equal(checkGroupLimit(i).reason,'group_name_required');});
test('zero members stops',()=>{const i=base();i.memberCount=0;assert.equal(checkGroupLimit(i).reason,'member_count_invalid');});
test('custom caps',()=>{const i=base();i.policy={groupCaps:[0,0,2,20]};assert.equal(checkGroupLimit(i).derived.cap,20);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkGroupLimit(i).reason,'platform_reserved_escalate');});
test('policy bans reserved group',()=>{assert.equal(validateGroupLimitPolicy({reservedGroupAllowed:true}).ok,false);assert.equal(validateGroupLimitPolicy({groupCaps:[1]}).ok,false);assert.equal(validateGroupLimitPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkGroupLimit(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('free tier stops',()=>{const i=base();i.tier='free';assert.equal(checkGroupLimit(i).reason,'group_medium_tier_required');});
