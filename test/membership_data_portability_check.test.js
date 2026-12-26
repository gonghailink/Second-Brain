'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const{validatePortabilityPolicy,checkDataPortability}=require('../scripts/membership_data_portability_check.js');

const base=()=>({userId:'u1',tier:'entry',now:D(3),identityVerified:true,format:'json',scope:['profile data','brain articles'],generatedAt:D(0),exportHash:'a'.repeat(64)});
test('export ready logic only',()=>{const r=checkDataPortability(base());assert.equal(r.decision,'export_ready_logic_only');assert.equal(r.derived.scopeCount,2);assert.equal(r.price,null);assert.equal(r.dataPortabilityDelivered,false);});
test('link expired named',()=>{const i=base();i.now=D(10);assert.equal(checkDataPortability(i).decision,'export_link_expired_logic_only');});
test('no identity stops',()=>{const i=base();i.identityVerified=false;assert.equal(checkDataPortability(i).reason,'export_requires_identity_verification');});
test('bad format stops',()=>{const i=base();i.format='exe';assert.equal(checkDataPortability(i).reason,'invalid_export_format');});
test('duplicate scope stops',()=>{const i=base();i.scope=['profile data','profile data'];assert.equal(checkDataPortability(i).reason,'export_scope_duplicated');});
test('empty scope stops',()=>{const i=base();i.scope=[];assert.equal(checkDataPortability(i).reason,'export_scope_required');});
test('bad hash stops',()=>{const i=base();i.exportHash='xyz';assert.equal(checkDataPortability(i).reason,'export_hash_must_be_64hex');});
test('csv allowed',()=>{const i=base();i.format='csv';assert.equal(checkDataPortability(i).ok,true);});
test('future generated stops',()=>{const i=base();i.generatedAt=D(9);assert.equal(checkDataPortability(i).reason,'invalid_export_generated_at');});
test('reserved escalates',()=>{const i=base();i.features=['matrix_social'];assert.equal(checkDataPortability(i).reason,'platform_reserved_escalate');});
test('policy bans no identity',()=>{assert.equal(validatePortabilityPolicy({exportWithoutIdentityCheck:true}).ok,false);assert.equal(validatePortabilityPolicy({linkDays:99}).ok,false);});
test('forbidden by name only',()=>{const i=base();i.token='x';const r=checkDataPortability(i);assert.equal(r.field,'token');assert.equal(JSON.stringify(r).includes('"x"'),false);});
