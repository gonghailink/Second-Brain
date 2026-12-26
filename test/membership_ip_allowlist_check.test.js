'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateIpAllowlistPolicy,checkIpAllowlist}=require('../scripts/membership_ip_allowlist_check.js');
function base(){return{userId:'u1',tier:'medium',entries:['203.0.113.10','198.51.100.0/24'],enforce:true,currentIp:'203.0.113.10'};}
test('ready derived',()=>{const r=checkIpAllowlist(base());assert.equal(r.decision,'ip_allowlist_ready_logic_only');assert.equal(r.derived.entryCount,2);assert.equal(r.derived.remaining,3);assert.equal(r.price,null);assert.equal(r.sellable,0);assert.equal(r.ipAllowlistDelivered,false);assert.equal(r.flipsTrueNumber,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('free stops',()=>{const i=base();i.tier='free';assert.equal(checkIpAllowlist(i).reason,'ip_allowlist_entry_tier_up');});
test('allow all stops',()=>{const i=base();i.entries=['0.0.0.0/0'];assert.equal(checkIpAllowlist(i).reason,'allow_all_never');});
test('bad ip stops',()=>{const i=base();i.entries=['999.1.1.1'];assert.equal(checkIpAllowlist(i).reason,'entry_not_ipv4_or_cidr');});
test('duplicate stops',()=>{const i=base();i.entries=['203.0.113.10','203.0.113.10'];assert.equal(checkIpAllowlist(i).reason,'entry_duplicate');});
test('over cap stops',()=>{const i=base();i.tier='entry';i.entries=['203.0.113.1','203.0.113.2','203.0.113.3'];i.currentIp='203.0.113.1';assert.equal(checkIpAllowlist(i).reason,'entry_count_over_tier_cap');});
test('not listed stops',()=>{const i=base();i.currentIp='192.0.2.9';assert.equal(checkIpAllowlist(i).reason,'current_ip_not_allowlisted');});
test('slash32 hit',()=>{const i=base();i.entries=['203.0.113.10/32'];assert.equal(checkIpAllowlist(i).ok,true);});
test('empty stops',()=>{const i=base();i.entries=[];assert.equal(checkIpAllowlist(i).reason,'entries_required');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkIpAllowlist(i).reason,'platform_reserved_escalate');});
test('policy bans',()=>{assert.equal(validateIpAllowlistPolicy({allowAllAllowed:true}).ok,false);assert.equal(validateIpAllowlistPolicy({maxEntriesCap:0}).ok,false);assert.equal(validateIpAllowlistPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.token='x';const r=checkIpAllowlist(i);assert.equal(r.field,'token');assert.equal(JSON.stringify(r).includes('"x"'),false);});
