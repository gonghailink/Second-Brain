'use strict';
/** membership_trial_extension_check.js — 会员试用延期判定（纯逻辑，图纸行:会员系统真接线）
 * 铁律：计数/时长/金额只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,trialExtensionDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,trialExtensionDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}
const TIERS=['free','entry','medium','advanced'];

function validateTrialExtensionPolicy(p={}){const errors=[];
 if(p.unlimitedExtensionsAllowed)errors.push('trial_extension_must_be_capped');
 if(p.autoChargeOnExtension)errors.push('trial_extension_no_auto_charge');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={maxExtensionDays:7,maxExtensions:1};
 if(p.maxExtensionDays!==undefined){if(!Number.isInteger(p.maxExtensionDays)||p.maxExtensionDays<1||p.maxExtensionDays>30)errors.push('maxExtensionDays_out_of_config_range');else cfg.maxExtensionDays=p.maxExtensionDays;}
 if(p.maxExtensions!==undefined){if(!Number.isInteger(p.maxExtensions)||p.maxExtensions<0||p.maxExtensions>5)errors.push('maxExtensions_out_of_config_range');else cfg.maxExtensions=p.maxExtensions;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,trialExtensionDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkTrialExtension(input={}){const g=gate(input);if(g)return g;
 const policy=validateTrialExtensionPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 const now=parseTime(input.now);if(now===null)return stop('invalid_now');const base=baseOf(input);
 const trialEndsAt=parseTime(input.trialEndsAt);if(trialEndsAt===null)return stop('trial_end_required');
 if(now>=trialEndsAt)return stop('trial_already_ended');
 if(!Number.isInteger(input.extensionsUsed)||input.extensionsUsed<0)return stop('extensions_used_invalid');
 if(input.extensionsUsed>=policy.maxExtensions)return stop('trial_extension_limit_reached');
 if(!Number.isInteger(input.extensionDays)||input.extensionDays<1||input.extensionDays>policy.maxExtensionDays)return stop('extension_days_out_of_range');
 if(!isRealText(input.reason))return stop('extension_reason_required');
 const derived={extensionDays:input.extensionDays,extensionsRemaining:policy.maxExtensions-input.extensionsUsed-1,newTrialEndsAt:new Date(trialEndsAt+input.extensionDays*24*3600*1000).toISOString(),autoCharge:false};
 return{ok:true,decision:'trial_extension_ready_logic_only',derived,...base};}
module.exports={validateTrialExtensionPolicy,checkTrialExtension};
