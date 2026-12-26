'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');

const{validateDataSyncPolicy,checkDataSync}=require('../scripts/membership_data_sync_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
const H='c'.repeat(64);
function base(){return{userId:'u1',tier:'medium',now:D(0),deviceHash:H,encrypted:true,deviceCount:3,intervalMinutes:60};}
test('ready derived syncs',()=>{const r=checkDataSync(base());assert.equal(r.decision,'data_sync_ready_logic_only');assert.equal(r.derived.syncsPerDay,24);assert.equal(r.derived.devicesRemaining,2);assert.equal(r.price,null);assert.equal(r.dataSyncDelivered,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('device cap stops',()=>{const i=base();i.deviceCount=6;assert.equal(checkDataSync(i).reason,'sync_device_cap_exceeded');});
test('interval too small stops',()=>{const i=base();i.intervalMinutes=5;assert.equal(checkDataSync(i).reason,'sync_interval_below_tier_minimum');});
test('unencrypted stops',()=>{const i=base();i.encrypted=false;assert.equal(checkDataSync(i).reason,'data_sync_encryption_required');});
test('free daily only',()=>{const i=base();i.tier='free';i.deviceCount=1;i.intervalMinutes=1440;assert.equal(checkDataSync(i).derived.syncsPerDay,1);});
test('missing hash stops',()=>{const i=base();i.deviceHash='x';assert.equal(checkDataSync(i).reason,'device_hash_required');});
test('zero devices stops',()=>{const i=base();i.deviceCount=0;assert.equal(checkDataSync(i).reason,'device_count_invalid');});
test('custom caps',()=>{const i=base();i.policy={deviceCaps:[1,2,9,10]};assert.equal(checkDataSync(i).derived.deviceCap,9);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkDataSync(i).reason,'platform_reserved_escalate');});
test('policy bans plaintext',()=>{assert.equal(validateDataSyncPolicy({plaintextSyncAllowed:true}).ok,false);assert.equal(validateDataSyncPolicy({deviceCaps:[1]}).ok,false);assert.equal(validateDataSyncPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkDataSync(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('next sync derived',()=>{assert.equal(checkDataSync(base()).derived.nextSyncAt,new Date(Date.UTC(2026,11,25,1)).toISOString());});
