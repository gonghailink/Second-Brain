'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateApiScopePolicy,checkApiScope}=require('../scripts/membership_api_scope_check.js');
function base(){return{userId:'u1',tier:'medium',requestedScopes:['brain.read','brain.write','data.read']};}
test('ready derived',()=>{const r=checkApiScope(base());assert.equal(r.decision,'api_scope_ready_logic_only');assert.equal(r.derived.scopeCount,3);assert.equal(r.derived.remaining,2);assert.equal(r.derived.writeCount,1);assert.equal(r.price,null);assert.equal(r.sellable,0);assert.equal(r.apiScopeDelivered,false);assert.equal(r.flipsTrueNumber,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('free read ok',()=>{const i=base();i.tier='free';i.requestedScopes=['brain.read'];assert.equal(checkApiScope(i).ok,true);});
test('free write stops',()=>{const i=base();i.tier='free';i.requestedScopes=['brain.write'];assert.equal(checkApiScope(i).reason,'write_scope_requires_paid');});
test('admin scope stops',()=>{const i=base();i.requestedScopes=['admin.all'];assert.equal(checkApiScope(i).reason,'admin_scope_never_via_api');});
test('unknown scope stops',()=>{const i=base();i.requestedScopes=['brain.delete'];assert.equal(checkApiScope(i).reason,'scope_not_whitelisted');});
test('duplicate stops',()=>{const i=base();i.requestedScopes=['brain.read','brain.read'];assert.equal(checkApiScope(i).reason,'scope_duplicate');});
test('over cap stops',()=>{const i=base();i.tier='entry';i.requestedScopes=['brain.read','data.read','market.read','account.read'];assert.equal(checkApiScope(i).reason,'scope_count_over_tier_cap');});
test('empty stops',()=>{const i=base();i.requestedScopes=[];assert.equal(checkApiScope(i).reason,'scopes_required');});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkApiScope(i).reason,'tier_invalid');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkApiScope(i).reason,'platform_reserved_escalate');});
test('policy bans',()=>{assert.equal(validateApiScopePolicy({adminScopeAllowed:true}).ok,false);assert.equal(validateApiScopePolicy({writeOnFreeAllowed:true}).ok,false);assert.equal(validateApiScopePolicy({maxScopesCap:0}).ok,false);assert.equal(validateApiScopePolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.apiKey='x';const r=checkApiScope(i);assert.equal(r.field,'apiKey');assert.equal(JSON.stringify(r).includes('"x"'),false);});
