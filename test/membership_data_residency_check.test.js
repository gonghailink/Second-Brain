'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateDataResidencyPolicy,checkDataResidency}=require('../scripts/membership_data_residency_check.js');
function base(){return{userId:'u1',tier:'advanced',chosenRegion:'eu',storageRegion:'eu'};}
test('compliant logic only',()=>{const r=checkDataResidency(base());assert.equal(r.decision,'residency_compliant_logic_only');assert.equal(r.derived.compliant,true);assert.equal(r.price,null);assert.equal(r.residencyDelivered,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('noncompliant named',()=>{const i=base();i.storageRegion='us';assert.equal(checkDataResidency(i).decision,'residency_noncompliant_named_logic_only');});
test('region whitelist',()=>{const i=base();i.chosenRegion='moon';assert.equal(checkDataResidency(i).reason,'residency_region_not_whitelisted');});
test('storage whitelist',()=>{const i=base();i.storageRegion='moon';assert.equal(checkDataResidency(i).reason,'storage_region_not_whitelisted');});
test('migration needs consent',()=>{const i=base();i.storageRegion='us';i.migrationRequested=true;assert.equal(checkDataResidency(i).reason,'cross_region_migration_requires_consent');});
test('migration with consent ready',()=>{const i=base();i.storageRegion='us';i.migrationRequested=true;i.userConsent=true;assert.equal(checkDataResidency(i).decision,'residency_migration_ready_logic_only');});
test('legal hold blocks migration',()=>{const i=base();i.migrationRequested=true;i.userConsent=true;i.legalHold=true;assert.equal(checkDataResidency(i).reason,'legal_hold_blocks_migration');});
test('config regions subset',()=>{const i=base();i.policy={regions:['us']};assert.equal(checkDataResidency(i).reason,'residency_region_not_whitelisted');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkDataResidency(i).reason,'platform_reserved_escalate');});
test('policy bans silent cross region',()=>{assert.equal(validateDataResidencyPolicy({silentCrossRegionAllowed:true}).ok,false);assert.equal(validateDataResidencyPolicy({regions:['moon']}).ok,false);assert.equal(validateDataResidencyPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkDataResidency(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('apac compliant',()=>{const i=base();i.chosenRegion='apac';i.storageRegion='apac';assert.equal(checkDataResidency(i).derived.compliant,true);});
