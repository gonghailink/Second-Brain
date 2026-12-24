'use strict';
/** membership_invite_code_check.js — 会员邀请码判定：只认码哈希、有效期与使用上限草案、防自邀与重复兑换（纯逻辑，图纸行:会员系统真接线）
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
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,inviteCodeDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function baseOf(i){return{userId:i.userId,tier:i.tier,configIsDraft:true,charge:0,price:null,sellable:0,inviteCodeDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function prelude(i,policyFn){const f=findForbidden(i);if(f)return stop('forbidden_field_present',{field:f});const p=policyFn(i.policy);if(!p.ok)return stop('policy_invalid',{errors:p.errors});if(typeof i.userId!=='string'||!i.userId.trim())return stop('user_id_required');const now=pt(i.now);if(now===null)return stop('invalid_now');const cells=i.caseCells||i.features||[];if(Array.isArray(cells))for(const c of cells){const fe=c&&typeof c==='object'?c.feature:c;if(RESERVED.includes(fe))return stop('platform_reserved_escalate',{feature:fe});}return{policy:p,now};}

function validateInvitePolicy(p={}){const e=[];if(p.plainCodeStorageAllowed)e.push('invite_code_must_be_hashed');const c={maxUses:5,validDays:30};if(p.maxUses!==undefined){if(!Number.isInteger(p.maxUses)||p.maxUses<1||p.maxUses>100)e.push('maxUses_out_of_config_range');else c.maxUses=p.maxUses;}if(p.validDays!==undefined){if(!Number.isInteger(p.validDays)||p.validDays<1||p.validDays>365)e.push('validDays_out_of_config_range');else c.validDays=p.validDays;}return{ok:e.length===0,errors:e,...c,configIsDraft:true,price:null,sellable:0,matrixSocial:'OFF_RESERVED'};}
function checkInviteCode(i={}){const pre=prelude(i,validateInvitePolicy);if(pre.decision)return pre;if(!hashOk(i.codeHash))return stop('code_hash_required');const issued=pt(i.issuedAt);if(issued===null||issued>pre.now)return stop('invalid_issued_at');if(!Array.isArray(i.redemptions))return stop('redemptions_must_be_array');if(i.redemptions.some(r=>typeof r!=='string'||!r.trim()))return stop('redeemer_id_required');if(new Set(i.redemptions).size!==i.redemptions.length)return stop('duplicate_redemption');const derived={usedCount:i.redemptions.length,maxUses:pre.policy.maxUses,ageDays:Math.floor((pre.now-issued)/DAY)};if(i.redeemerId!==undefined){if(typeof i.redeemerId!=='string'||!i.redeemerId.trim())return stop('redeemer_id_required');if(i.redeemerId===i.userId)return stop('self_invite_not_allowed');if(i.redemptions.includes(i.redeemerId))return{ok:true,decision:'already_redeemed_logic_only',derived,...baseOf(i)};}if(derived.ageDays>pre.policy.validDays)return{ok:true,decision:'invite_code_expired_logic_only',derived,...baseOf(i)};if(derived.usedCount>=pre.policy.maxUses)return{ok:true,decision:'invite_code_exhausted_logic_only',derived,...baseOf(i)};return{ok:true,decision:'invite_code_redeemable_logic_only',derived,...baseOf(i)};}
module.exports={validateInvitePolicy,checkInviteCode};
