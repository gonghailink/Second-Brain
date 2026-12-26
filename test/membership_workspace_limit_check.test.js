'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateWorkspaceLimitPolicy,checkWorkspaceLimit}=require('../scripts/membership_workspace_limit_check.js');
function base(){return{userId:'u1',tier:'entry',current:2};}
test('ready derived remaining',()=>{const r=checkWorkspaceLimit(base());assert.equal(r.decision,'workspace_create_ready_logic_only');assert.equal(r.derived.limit,3);assert.equal(r.derived.remaining,1);assert.equal(r.derived.afterCreate,3);assert.equal(r.price,null);assert.equal(r.sellable,0);assert.equal(r.workspaceLimitDelivered,false);assert.equal(r.flipsTrueNumber,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('at limit stops',()=>{const i=base();i.current=3;assert.equal(checkWorkspaceLimit(i).reason,'workspace_limit_reached');});
test('free one only',()=>{const i=base();i.tier='free';i.current=1;assert.equal(checkWorkspaceLimit(i).ok,false);i.current=0;assert.equal(checkWorkspaceLimit(i).derived.remaining,1);});
test('advanced thirty',()=>{const i=base();i.tier='advanced';i.current=29;assert.equal(checkWorkspaceLimit(i).derived.remaining,1);});
test('medium ten',()=>{const i=base();i.tier='medium';i.current=0;assert.equal(checkWorkspaceLimit(i).derived.limit,10);});
test('negative stops',()=>{const i=base();i.current=-1;assert.equal(checkWorkspaceLimit(i).reason,'current_must_be_nonnegative_integer');});
test('float stops',()=>{const i=base();i.current=1.5;assert.equal(checkWorkspaceLimit(i).ok,false);});
test('tier invalid stops',()=>{const i=base();i.tier='vip';assert.equal(checkWorkspaceLimit(i).reason,'tier_invalid');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkWorkspaceLimit(i).reason,'platform_reserved_escalate');});
test('policy bans unlimited',()=>{assert.equal(validateWorkspaceLimitPolicy({unlimitedAllowed:true}).ok,false);assert.equal(validateWorkspaceLimitPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkWorkspaceLimit(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('missing user stops',()=>{const i=base();delete i.userId;assert.equal(checkWorkspaceLimit(i).reason,'user_id_required');});
