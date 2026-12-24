'use strict';
/** membership_trash_recovery_check.js — 会员回收站恢复判定：保留期草案、仅本人恢复、法律保留永不清理、清理须显式确认（纯逻辑，图纸行:会员系统真接线）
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
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,trashRecoveryDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function baseOf(i){return{userId:i.userId,tier:i.tier,configIsDraft:true,charge:0,price:null,sellable:0,trashRecoveryDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function prelude(i,policyFn){const f=findForbidden(i);if(f)return stop('forbidden_field_present',{field:f});const p=policyFn(i.policy);if(!p.ok)return stop('policy_invalid',{errors:p.errors});if(typeof i.userId!=='string'||!i.userId.trim())return stop('user_id_required');const now=pt(i.now);if(now===null)return stop('invalid_now');const cells=i.caseCells||i.features||[];if(Array.isArray(cells))for(const c of cells){const fe=c&&typeof c==='object'?c.feature:c;if(RESERVED.includes(fe))return stop('platform_reserved_escalate',{feature:fe});}return{policy:p,now};}

function validateTrashPolicy(p={}){const e=[];if(p.purgeLegalHoldAllowed)e.push('legal_hold_must_never_purge');const c={retentionDays:30};if(p.retentionDays!==undefined){if(!Number.isInteger(p.retentionDays)||p.retentionDays<1||p.retentionDays>365)e.push('retentionDays_out_of_config_range');else c.retentionDays=p.retentionDays;}return{ok:e.length===0,errors:e,...c,configIsDraft:true,price:null,sellable:0,matrixSocial:'OFF_RESERVED'};}
function checkTrashRecovery(i={}){const pre=prelude(i,validateTrashPolicy);if(pre.decision)return pre;if(typeof i.ownerId!=='string'||!i.ownerId.trim())return stop('owner_id_required');if(i.userId!==i.ownerId)return stop('only_owner_can_recover');const deleted=pt(i.deletedAt);if(deleted===null||deleted>pre.now)return stop('invalid_deleted_at');const ageDays=Math.floor((pre.now-deleted)/DAY);const derived={ageDays,daysRemaining:Math.max(0,pre.policy.retentionDays-ageDays),legalHold:i.legalHold===true};if(i.action==='purge'){if(derived.legalHold)return stop('legal_hold_must_never_purge');if(i.explicitConfirm!==true)return stop('purge_requires_explicit_confirm');if(ageDays<pre.policy.retentionDays)return{ok:true,decision:'trash_retention_not_expired_logic_only',derived,...baseOf(i)};return{ok:true,decision:'trash_purge_allowed_logic_only',derived,...baseOf(i)};}if(i.action==='restore'){if(ageDays>pre.policy.retentionDays&&!derived.legalHold)return{ok:true,decision:'trash_expired_logic_only',derived,...baseOf(i)};return{ok:true,decision:'trash_restore_allowed_logic_only',derived,...baseOf(i)};}return stop('invalid_trash_action');}
module.exports={validateTrashPolicy,checkTrashRecovery};
