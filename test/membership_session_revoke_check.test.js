'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateSessionRevokePolicy,checkSessionRevoke}=require('../scripts/membership_session_revoke_check.js');
function base(){return{userId:'u1',tier:'entry',sessions:[{id:'sess-1',ownerId:'u1',current:true},{id:'sess-2',ownerId:'u1'}],targetSessionId:'sess-2'};}
test('revoke ready derived',()=>{const r=checkSessionRevoke(base());assert.equal(r.decision,'session_revoke_ready_logic_only');assert.equal(r.derived.remainingCount,1);assert.equal(r.price,null);assert.equal(r.sessionRevokeDelivered,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('own only',()=>{const i=base();i.sessions[1].ownerId='u2';assert.equal(checkSessionRevoke(i).reason,'session_revoke_own_only');});
test('duplicate ids stop',()=>{const i=base();i.sessions[1].id='sess-1';assert.equal(checkSessionRevoke(i).reason,'session_ids_duplicated');});
test('target not found',()=>{const i=base();i.targetSessionId='sess-9';assert.equal(checkSessionRevoke(i).reason,'target_session_not_found');});
test('current needs confirm',()=>{const i=base();i.targetSessionId='sess-1';assert.equal(checkSessionRevoke(i).reason,'revoke_current_session_requires_confirm');});
test('current with confirm ok',()=>{const i=base();i.targetSessionId='sess-1';i.confirmed=true;assert.equal(checkSessionRevoke(i).decision,'session_revoke_ready_logic_only');});
test('revoke all needs reauth',()=>{const i=base();i.revokeAll=true;assert.equal(checkSessionRevoke(i).reason,'revoke_all_requires_reauthentication');});
test('revoke all ready',()=>{const i=base();i.revokeAll=true;i.reauthenticated=true;const r=checkSessionRevoke(i);assert.equal(r.derived.revokedCount,2);assert.equal(r.derived.remainingCount,0);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkSessionRevoke(i).reason,'platform_reserved_escalate');});
test('policy bans revoke others',()=>{assert.equal(validateSessionRevokePolicy({revokeOthersAllowed:true}).ok,false);assert.equal(validateSessionRevokePolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.sessionId='x';const r=checkSessionRevoke(i);assert.equal(r.field,'sessionId');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('empty sessions stop',()=>{const i=base();i.sessions=[];assert.equal(checkSessionRevoke(i).reason,'sessions_required');});
