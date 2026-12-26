'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validatePermissionGrantPolicy,checkPermissionGrant}=require('../scripts/membership_permission_grant_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return{userId:'u1',tier:'medium',now:D(0),permission:'export-data',grantorHasPermission:true,granteeId:'u2',grantDays:7};}
test('ready derived expiry',()=>{const r=checkPermissionGrant(base());assert.equal(r.decision,'permission_grant_ready_logic_only');assert.equal(r.derived.expiresAt,D(7));assert.equal(r.derived.autoRevoke,true);assert.equal(r.price,null);assert.equal(r.permissionGrantDelivered,false);});
test('grantor lacks stops',()=>{const i=base();i.grantorHasPermission=false;assert.equal(checkPermissionGrant(i).reason,'grantor_lacks_permission');});
test('self grant stops',()=>{const i=base();i.granteeId='u1';assert.equal(checkPermissionGrant(i).reason,'cannot_grant_to_self');});
test('too long stops',()=>{const i=base();i.grantDays=31;assert.equal(checkPermissionGrant(i).reason,'grant_days_out_of_range');});
test('zero days stops',()=>{const i=base();i.grantDays=0;assert.equal(checkPermissionGrant(i).reason,'grant_days_out_of_range');});
test('grantee required',()=>{const i=base();i.granteeId='';assert.equal(checkPermissionGrant(i).reason,'grantee_required');});
test('custom cap',()=>{const i=base();i.policy={maxGrantDays:90};i.grantDays=60;assert.equal(checkPermissionGrant(i).ok,true);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkPermissionGrant(i).reason,'platform_reserved_escalate');});
test('policy bans regrant permanent',()=>{assert.equal(validatePermissionGrantPolicy({regrantAllowed:true}).ok,false);assert.equal(validatePermissionGrantPolicy({permanentAllowed:true}).ok,false);assert.equal(validatePermissionGrantPolicy({maxGrantDays:0}).ok,false);assert.equal(validatePermissionGrantPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkPermissionGrant(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('placeholder permission stops',()=>{const i=base();i.permission='无';assert.equal(checkPermissionGrant(i).reason,'permission_required');});
test('free tier grant logic',()=>{const i=base();i.tier='free';assert.equal(checkPermissionGrant(i).ok,true);});
