'use strict';
const{test}=require('node:test');const assert=require('node:assert/strict');

const{validateScheduledTaskPolicy,checkScheduledTask}=require('../scripts/membership_scheduled_task_check.js');
const D=d=>new Date(Date.UTC(2026,11,25)+d*24*3600*1000).toISOString();
function base(){return{userId:'u1',tier:'medium',now:D(0),taskName:'daily digest',existingTasks:2,intervalMinutes:60};}
test('ready derived runs',()=>{const r=checkScheduledTask(base());assert.equal(r.decision,'scheduled_task_ready_logic_only');assert.equal(r.derived.runsPerDay,24);assert.equal(r.derived.remainingAfter,7);assert.equal(r.price,null);assert.equal(r.scheduledTaskDelivered,false);assert.equal(r.matrixSocial,'OFF_RESERVED');});
test('free tier stops',()=>{const i=base();i.tier='free';assert.equal(checkScheduledTask(i).reason,'scheduled_task_paid_tier_required');});
test('cap reached stops',()=>{const i=base();i.existingTasks=10;assert.equal(checkScheduledTask(i).reason,'scheduled_task_cap_reached');});
test('interval too small stops',()=>{const i=base();i.intervalMinutes=5;assert.equal(checkScheduledTask(i).reason,'interval_below_tier_minimum');});
test('irreversible needs confirm',()=>{const i=base();i.irreversible=true;assert.equal(checkScheduledTask(i).reason,'irreversible_task_confirmation_required');});
test('irreversible confirmed ok',()=>{const i=base();i.irreversible=true;i.confirmed=true;assert.equal(checkScheduledTask(i).ok,true);});
test('name required',()=>{const i=base();i.taskName='x';assert.equal(checkScheduledTask(i).reason,'task_name_required');});
test('custom caps',()=>{const i=base();i.policy={taskCaps:[0,1,20,30]};assert.equal(checkScheduledTask(i).derived.cap,20);});
test('reserved escalates',()=>{const i=base();i.feature='matrix_social';assert.equal(checkScheduledTask(i).reason,'platform_reserved_escalate');});
test('policy bans unconfirmed irreversible',()=>{assert.equal(validateScheduledTaskPolicy({irreversibleWithoutConfirmAllowed:true}).ok,false);assert.equal(validateScheduledTaskPolicy({taskCaps:[1]}).ok,false);assert.equal(validateScheduledTaskPolicy({}).configIsDraft,true);});
test('forbidden by name only',()=>{const i=base();i.secret='x';const r=checkScheduledTask(i);assert.equal(r.field,'secret');assert.equal(JSON.stringify(r).includes('"x"'),false);});
test('next run derived',()=>{assert.equal(checkScheduledTask(base()).derived.nextRunAt,new Date(Date.UTC(2026,11,25,1)).toISOString());});
