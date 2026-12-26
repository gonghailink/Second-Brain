'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateCustomRolePolicy,checkCustomRole}=require('../scripts/membership_custom_role_check.js');
function base(){return{userId:'u1',tier:'medium',roleName:'data-editor',permissions:['read','write'],existingRoleCount:2};}
test('ready derived',()=>{const r=checkCustomRole(base());assert.equal(r.decision,'custom_role_ready_logic_only');assert.equal(r.derived.permissionCount,2);assert.equal(r.derived.roleCountAfter,3);assert.equal(r.price,null);assert.equal(r.customRoleDelivered,false);});
test('free stops',()=>{const i=base();i.tier='free';assert.equal(checkCustomRole(i).reason,'custom_role_requires_medium_or_above');});
test('entry stops',()=>{const i=base();i.tier='entry';assert.equal(checkCustomRole(i).reason,'custom_role_requires_medium_or_above');});
test('bad permission named',()=>{const i=base();i.permissions=['read','owner'];const r=checkCustomRole(i);assert.equal(r.reason,'permission_not_allowlisted');assert.deepEqual(r.permissions,['owner']);});
test('duplicate stops',()=>{const i=base();i.permissions=['read','read'];assert.equal(checkCustomRole(i).reason,'permissions_duplicated');});
test('cap stops',()=>{const i=base();i.existingRoleCount=10;assert.equal(checkCustomRole(i).reason,'custom_role_cap_reached');});
test('placeholder name stops',()=>{const i=base();i.roleName='无';assert.equal(checkCustomRole(i).reason,'role_name_required');});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkCustomRole(i).reason,'platform_reserved_escalate');});
test('policy bans escalation',()=>{assert.equal(validateCustomRolePolicy({ownerEscalationAllowed:true}).ok,false);assert.equal(validateCustomRolePolicy({freeTierAllowed:true}).ok,false);assert.equal(validateCustomRolePolicy({maxRoles:0}).ok,false);assert.equal(validateCustomRolePolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.password='x';const r=checkCustomRole(i);assert.equal(r.field,'password');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('empty permissions stops',()=>{const i=base();i.permissions=[];assert.equal(checkCustomRole(i).reason,'permissions_required');});
test('advanced allowed',()=>{const i=base();i.tier='advanced';assert.equal(checkCustomRole(i).ok,true);});
