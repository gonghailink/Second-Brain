'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');

const {validateGracePolicy,checkGracePeriod}=require('../scripts/membership_grace_period_check.js');
const D=(d)=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return{userId:'u1',tier:'entry',now:D(3),expiredAt:D(0)};}
test('in grace read only logic only',()=>{const r=checkGracePeriod(base());
 assert.equal(r.decision,'in_grace_period_logic_only');
 assert.equal(r.derived.accessDuringGrace,'read_only_data_retained');
 assert.equal(r.dataRetained,true);assert.equal(r.gracePeriodDelivered,false);assert.equal(r.price,null);});
test('not expired named',()=>{const i=base();i.now=D(-1);
 assert.equal(checkGracePeriod(i).decision,'not_expired_logic_only');});
test('payment within grace restores',()=>{const i=base();i.paymentConfirmed=true;
 assert.equal(checkGracePeriod(i).decision,'restored_within_grace_logic_only');});
test('grace expired downgrades free',()=>{const i=base();i.now=D(10);
 assert.equal(checkGracePeriod(i).decision,'grace_expired_downgrade_free_logic_only');});
test('payment after grace not restore path',()=>{const i=base();i.now=D(10);i.paymentConfirmed=true;
 assert.equal(checkGracePeriod(i).decision,'grace_expired_downgrade_free_logic_only');});
test('grace end derived',()=>{assert.equal(checkGracePeriod(base()).derived.graceEndsAt,D(7));});
test('configurable grace',()=>{const i=base();i.now=D(10);i.policy={graceMs:14*24*3600*1000};
 assert.equal(checkGracePeriod(i).decision,'in_grace_period_logic_only');});
test('zero grace immediate downgrade',()=>{const i=base();i.now=D(1);i.policy={graceMs:0};
 assert.equal(checkGracePeriod(i).decision,'grace_expired_downgrade_free_logic_only');});
test('reserved feature escalates',()=>{const i=base();i.feature='matrix_social';
 assert.equal(checkGracePeriod(i).reason,'platform_reserved_escalate');});
test('policy bans full switches in grace',()=>{
 assert.equal(validateGracePolicy({graceKeepsFullSwitches:true}).ok,false);
 assert.equal(validateGracePolicy({graceMs:-1}).ok,false);
 assert.equal(validateGracePolicy({}).configIsDraft,true);});
test('forbidden field by name only',()=>{const i=base();i.secret='x';
 const r=checkGracePeriod(i);assert.equal(r.field,'secret');
 assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('invalid expired stops',()=>{const i=base();i.expiredAt='nope';
 assert.equal(checkGracePeriod(i).reason,'invalid_expired_at');});
