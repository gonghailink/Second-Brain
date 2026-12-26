'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');
const{validateAlertChannelPolicy,checkAlertChannel}=require('../scripts/membership_alert_channel_check.js');
const H='a'.repeat(64);
function base(){return{userId:'u1',tier:'entry',channel:'email',verified:true,destinationHash:H,existingChannels:['in_app']};}
test('ready derived count',()=>{const r=checkAlertChannel(base());assert.equal(r.decision,'alert_channel_ready_logic_only');assert.equal(r.derived.channelCountAfter,2);assert.equal(r.price,null);assert.equal(r.alertChannelDelivered,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('unverified stops',()=>{const i=base();i.verified=false;assert.equal(checkAlertChannel(i).reason,'alert_channel_requires_verified');});
test('channel invalid',()=>{const i=base();i.channel='pigeon';assert.equal(checkAlertChannel(i).reason,'alert_channel_invalid');});
test('duplicate stops',()=>{const i=base();i.existingChannels=['email'];assert.equal(checkAlertChannel(i).reason,'alert_channel_already_bound');});
test('cap stops',()=>{const i=base();i.existingChannels=['sms','webhook','in_app','email2','x'];assert.equal(checkAlertChannel(i).reason,'alert_channel_cap_reached');});
test('hash required',()=>{const i=base();i.destinationHash='plain@example.com';assert.equal(checkAlertChannel(i).reason,'destination_hash_required');});
test('free tier allowed',()=>{const i=base();i.tier='free';assert.equal(checkAlertChannel(i).ok,true);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkAlertChannel(i).reason,'platform_reserved_escalate');});
test('policy bans unverified',()=>{assert.equal(validateAlertChannelPolicy({unverifiedAllowed:true}).ok,false);assert.equal(validateAlertChannelPolicy({essentialMayDisableAll:true}).ok,false);assert.equal(validateAlertChannelPolicy({maxChannels:0}).ok,false);assert.equal(validateAlertChannelPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.token='x';const r=checkAlertChannel(i);assert.equal(r.field,'token');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('existing required',()=>{const i=base();delete i.existingChannels;assert.equal(checkAlertChannel(i).reason,'existing_channels_required');});
test('essential covered derived',()=>{assert.equal(checkAlertChannel(base()).derived.essentialCovered,true);});
