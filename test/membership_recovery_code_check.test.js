'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateRecoveryCodePolicy,checkRecoveryCode}=require('../scripts/membership_recovery_code_check.js');
const H=n=>String(n).padStart(64,'0');
function gen(){return{userId:'u1',tier:'entry',action:'generate',codeHashes:Array.from({length:10},(_,i)=>H(i+1))};}
test('generate ready',()=>{const r=checkRecoveryCode(gen());assert.equal(r.decision,'recovery_codes_generate_ready_logic_only');assert.equal(r.derived.remainingCount,10);assert.equal(r.price,null);assert.equal(r.recoveryCodeDelivered,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('count mismatch stops',()=>{const i=gen();i.codeHashes=i.codeHashes.slice(0,9);assert.equal(checkRecoveryCode(i).reason,'recovery_code_count_mismatch');});
test('plaintext hash stops',()=>{const i=gen();i.codeHashes[0]='ABCD-1234';assert.equal(checkRecoveryCode(i).reason,'recovery_codes_hash_only');});
test('duplicate hashes stop',()=>{const i=gen();i.codeHashes[1]=i.codeHashes[0];assert.equal(checkRecoveryCode(i).reason,'recovery_code_hashes_duplicated');});
test('regenerate invalidates old',()=>{const i=gen();i.regenerate=true;assert.equal(checkRecoveryCode(i).derived.oldCodesInvalidated,true);});
test('use ready remaining derived',()=>{const r=checkRecoveryCode({userId:'u1',tier:'entry',action:'use',presentedHash:H(1),unusedHashes:[H(1),H(2),H(3)],usedHashes:[]});assert.equal(r.decision,'recovery_code_use_ready_logic_only');assert.equal(r.derived.remainingCount,2);assert.equal(r.derived.lowRemainingWarning,true);});
test('already used stops',()=>{const r=checkRecoveryCode({userId:'u1',tier:'entry',action:'use',presentedHash:H(1),unusedHashes:[H(2)],usedHashes:[H(1)]});assert.equal(r.reason,'recovery_code_already_used');});
test('not recognised stops',()=>{const r=checkRecoveryCode({userId:'u1',tier:'entry',action:'use',presentedHash:H(9),unusedHashes:[H(2)],usedHashes:[]});assert.equal(r.reason,'recovery_code_not_recognised');});
test('reserved escalates',()=>{const i=gen();i.feature='matrix_social';assert.equal(checkRecoveryCode(i).reason,'platform_reserved_escalate');});
test('policy bans plaintext reuse',()=>{assert.equal(validateRecoveryCodePolicy({plaintextStoredAllowed:true}).ok,false);assert.equal(validateRecoveryCodePolicy({reuseAllowed:true}).ok,false);assert.equal(validateRecoveryCodePolicy({codeCount:1}).ok,false);assert.equal(validateRecoveryCodePolicy({}).configIsDraft,true);});
test('forbidden plaintext field',()=>{const i=gen();i.recoveryCode='x';const r=checkRecoveryCode(i);assert.equal(r.field,'recoveryCode');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('action invalid',()=>{const i=gen();i.action='peek';assert.equal(checkRecoveryCode(i).reason,'recovery_code_action_invalid');});
