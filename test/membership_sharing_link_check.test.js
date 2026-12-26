'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateSharingLinkPolicy,checkSharingLink}=require('../scripts/membership_sharing_link_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const H='c'.repeat(64);
function base(){return{userId:'u1',tier:'entry',now:D(0),resourceRef:'report-2026-q4',readOnly:true,linkHash:H};}
test('ready derived',()=>{const r=checkSharingLink(base());assert.equal(r.decision,'sharing_link_ready_logic_only');assert.equal(r.derived.expiresAt,D(30));assert.equal(r.derived.maxViews,100);assert.equal(r.price,null);assert.equal(r.sharingLinkDelivered,false);});
test('sensitive public stops',()=>{const i=base();i.sensitive=true;i.publicLink=true;assert.equal(checkSharingLink(i).reason,'sharing_link_no_sensitive_public');});
test('sensitive private ok',()=>{const i=base();i.sensitive=true;i.publicLink=false;assert.equal(checkSharingLink(i).ok,true);});
test('write link stops',()=>{const i=base();i.readOnly=false;assert.equal(checkSharingLink(i).reason,'sharing_link_must_be_read_only');});
test('hash required',()=>{const i=base();i.linkHash='plain-link';assert.equal(checkSharingLink(i).reason,'link_hash_required');});
test('placeholder resource stops',()=>{const i=base();i.resourceRef='无';assert.equal(checkSharingLink(i).reason,'resource_ref_required');});
test('free tier allowed',()=>{const i=base();i.tier='free';assert.equal(checkSharingLink(i).ok,true);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkSharingLink(i).reason,'platform_reserved_escalate');});
test('policy bans never expire sensitive',()=>{assert.equal(validateSharingLinkPolicy({neverExpiresAllowed:true}).ok,false);assert.equal(validateSharingLinkPolicy({sensitivePublicAllowed:true}).ok,false);assert.equal(validateSharingLinkPolicy({expireDays:0}).ok,false);assert.equal(validateSharingLinkPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkSharingLink(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('custom expiry',()=>{const i=base();i.policy={expireDays:7};assert.equal(checkSharingLink(i).derived.expiresAt,D(7));});
test('readOnly derived true',()=>{assert.equal(checkSharingLink(base()).derived.readOnly,true);});
