'use strict';
/** membership_device_slots_check.js — 会员设备席位判定：四档设备数0/2/5/10、设备去重、满席点名（纯逻辑，图纸行:会员系统真接线）
 * 铁律：平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 计数/时长/金额只认派生；草案配置 configIsDraft 不冒充承诺；
 * 凭证字段递归拒绝只报字段名；纯逻辑不落库不真执行，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','idNumber','passportNumber','inviteCodePlain','passkeyPrivateKey'];
function findForbidden(v,s=new Set()){if(!v||typeof v!=='object'||s.has(v))return null;s.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN.includes(k))return k;const h=findForbidden(val,s);if(h)return h;}return null;}
function pt(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function real(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function hashOk(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
const DAY=24*3600*1000;
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,deviceSlotsDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function baseOf(i){return{userId:i.userId,tier:i.tier,configIsDraft:true,charge:0,price:null,sellable:0,deviceSlotsDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function prelude(i,policyFn){const f=findForbidden(i);if(f)return stop('forbidden_field_present',{field:f});const p=policyFn(i.policy);if(!p.ok)return stop('policy_invalid',{errors:p.errors});if(typeof i.userId!=='string'||!i.userId.trim())return stop('user_id_required');const now=pt(i.now);if(now===null)return stop('invalid_now');const cells=i.caseCells||i.features||[];if(Array.isArray(cells))for(const c of cells){const fe=c&&typeof c==='object'?c.feature:c;if(RESERVED.includes(fe))return stop('platform_reserved_escalate',{feature:fe});}return{policy:p,now};}

const QUOTAS={free:0,entry:2,medium:5,advanced:10};
function validateDeviceSlotsPolicy(p={}){const e=[];const c={quotas:{...QUOTAS}};if(p.quotas!==undefined){if(!p.quotas||typeof p.quotas!=='object')e.push('quotas_must_be_object');else{let prev=-1;for(const t of['free','entry','medium','advanced']){const v=p.quotas[t];if(!Number.isInteger(v)||v<0||v>100)e.push('quota_'+t+'_out_of_config_range');else{if(v<prev)e.push('quotas_must_be_monotonic');prev=v;c.quotas[t]=v;}}}}return{ok:e.length===0,errors:e,...c,configIsDraft:true,price:null,sellable:0,matrixSocial:'OFF_RESERVED'};}
function checkDeviceSlots(i={}){const pre=prelude(i,validateDeviceSlotsPolicy);if(pre.decision)return pre;if(!(i.tier in QUOTAS))return stop('invalid_tier');if(!Array.isArray(i.devices))return stop('devices_must_be_array');const ids=i.devices.map(d=>d&&d.id);if(ids.some(id=>typeof id!=='string'||!id.trim()))return stop('device_id_required');if(new Set(ids).size!==ids.length)return stop('duplicate_device_id');const quota=pre.policy.quotas[i.tier];const derived={quota,activeDevices:ids.length,remaining:Math.max(0,quota-ids.length)};if(ids.length>quota)return{ok:true,decision:'device_slots_over_quota_logic_only',derived,...baseOf(i)};if(i.newDeviceId!==undefined){if(typeof i.newDeviceId!=='string'||!i.newDeviceId.trim())return stop('device_id_required');if(ids.includes(i.newDeviceId))return{ok:true,decision:'device_already_registered_logic_only',derived,...baseOf(i)};if(ids.length>=quota)return{ok:true,decision:'device_slot_full_logic_only',derived,...baseOf(i)};return{ok:true,decision:'device_slot_available_logic_only',derived,...baseOf(i)};}return{ok:true,decision:'device_slots_within_quota_logic_only',derived,...baseOf(i)};}
module.exports={validateDeviceSlotsPolicy,checkDeviceSlots};
