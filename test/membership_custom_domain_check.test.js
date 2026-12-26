'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateCustomDomainPolicy,checkCustomDomain}=require('../scripts/membership_custom_domain_check.js');
const H='a'.repeat(64);
function base(){return{userId:'u1',tier:'medium',domain:'brain.acme.example',ownershipVerified:true,txtRecordHash:H,sslEnabled:true,existingCount:0};}
test('ready derived',()=>{const r=checkCustomDomain(base());assert.equal(r.decision,'custom_domain_ready_logic_only');assert.equal(r.derived.remainingAfter,0);assert.equal(r.price,null);assert.equal(r.sellable,0);assert.equal(r.customDomainDelivered,false);assert.equal(r.flipsTrueNumber,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('entry stops',()=>{const i=base();i.tier='entry';assert.equal(checkCustomDomain(i).reason,'custom_domain_medium_tier_up');});
test('bad format stops',()=>{const i=base();i.domain='not a domain';assert.equal(checkCustomDomain(i).reason,'domain_format_invalid');});
test('platform domain stops',()=>{const i=base();i.domain='x.333200.xyz';assert.equal(checkCustomDomain(i).reason,'platform_domain_never_custom');});
test('unverified stops',()=>{const i=base();i.ownershipVerified=false;assert.equal(checkCustomDomain(i).reason,'domain_ownership_must_verify');});
test('bad hash stops',()=>{const i=base();i.txtRecordHash='abc';assert.equal(checkCustomDomain(i).reason,'domain_ownership_must_verify');});
test('no ssl stops',()=>{const i=base();i.sslEnabled=false;assert.equal(checkCustomDomain(i).reason,'domain_ssl_required');});
test('over cap stops',()=>{const i=base();i.existingCount=1;assert.equal(checkCustomDomain(i).reason,'domain_count_over_tier_cap');});
test('advanced three',()=>{const i=base();i.tier='advanced';i.existingCount=2;const r=checkCustomDomain(i);assert.equal(r.ok,true);assert.equal(r.derived.cap,3);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkCustomDomain(i).reason,'platform_reserved_escalate');});
test('policy bans',()=>{assert.equal(validateCustomDomainPolicy({unverifiedAllowed:true}).ok,false);assert.equal(validateCustomDomainPolicy({plainHttpAllowed:true}).ok,false);assert.equal(validateCustomDomainPolicy({maxDomainsCap:0}).ok,false);assert.equal(validateCustomDomainPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkCustomDomain(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
