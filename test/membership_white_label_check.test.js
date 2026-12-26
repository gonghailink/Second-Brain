'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateWhiteLabelPolicy,checkWhiteLabel}=require('../scripts/membership_white_label_check.js');
const H='b'.repeat(64);
function base(){return{userId:'u1',tier:'advanced',brandName:'Acme Brain',logoHash:H,primaryColor:'#123abc',removeAttribution:true};}
test('ready derived',()=>{const r=checkWhiteLabel(base());assert.equal(r.decision,'white_label_ready_logic_only');assert.equal(r.derived.attributionRemoved,true);assert.equal(r.price,null);assert.equal(r.sellable,0);assert.equal(r.whiteLabelDelivered,false);assert.equal(r.flipsTrueNumber,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('medium stops',()=>{const i=base();i.tier='medium';assert.equal(checkWhiteLabel(i).reason,'white_label_advanced_tier_only_draft');});
test('placeholder brand stops',()=>{const i=base();i.brandName='无';assert.equal(checkWhiteLabel(i).reason,'brand_name_invalid');});
test('impersonation stops',()=>{const i=base();i.brandName='Nexus Prime Clone';assert.equal(checkWhiteLabel(i).reason,'brand_impersonation_never');});
test('bad logo stops',()=>{const i=base();i.logoHash='x';assert.equal(checkWhiteLabel(i).reason,'logo_hash_required');});
test('bad color stops',()=>{const i=base();i.primaryColor='blue';assert.equal(checkWhiteLabel(i).reason,'primary_color_invalid');});
test('keep attribution ok',()=>{const i=base();i.removeAttribution=false;assert.equal(checkWhiteLabel(i).derived.attributionRemoved,false);});
test('long brand stops',()=>{const i=base();i.brandName='A'.repeat(41);assert.equal(checkWhiteLabel(i).reason,'brand_name_invalid');});
test('tier invalid',()=>{const i=base();i.tier='vip';assert.equal(checkWhiteLabel(i).reason,'tier_invalid');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkWhiteLabel(i).reason,'platform_reserved_escalate');});
test('policy bans',()=>{assert.equal(validateWhiteLabelPolicy({impersonationAllowed:true}).ok,false);assert.equal(validateWhiteLabelPolicy({maxBrandNameLength:0}).ok,false);assert.equal(validateWhiteLabelPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.password='x';const r=checkWhiteLabel(i);assert.equal(r.field,'password');assert.equal(JSON.stringify(r).includes('"x"'),false);});
