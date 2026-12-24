'use strict';
/** membership_suspension_check.js — 会员账号停用处置判定：事由白名单、停用期草案、数据保留、申诉权（纯逻辑，图纸行:会员系统真接线）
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
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,suspensionDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function baseOf(i){return{userId:i.userId,tier:i.tier,configIsDraft:true,charge:0,price:null,sellable:0,suspensionDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function prelude(i,policyFn){const f=findForbidden(i);if(f)return stop('forbidden_field_present',{field:f});const p=policyFn(i.policy);if(!p.ok)return stop('policy_invalid',{errors:p.errors});if(typeof i.userId!=='string'||!i.userId.trim())return stop('user_id_required');const now=pt(i.now);if(now===null)return stop('invalid_now');const cells=i.caseCells||i.features||[];if(Array.isArray(cells))for(const c of cells){const fe=c&&typeof c==='object'?c.feature:c;if(RESERVED.includes(fe))return stop('platform_reserved_escalate',{feature:fe});}return{policy:p,now};}

const REASONS=['abuse','fraud','spam','security','legal'];
function validateSuspensionPolicy(p={}){const e=[];if(p.deleteDataOnSuspensionAllowed)e.push('suspension_must_retain_data');const c={maxSuspensionDays:90};if(p.maxSuspensionDays!==undefined){if(!Number.isInteger(p.maxSuspensionDays)||p.maxSuspensionDays<1||p.maxSuspensionDays>365)e.push('maxSuspensionDays_out_of_config_range');else c.maxSuspensionDays=p.maxSuspensionDays;}return{ok:e.length===0,errors:e,...c,configIsDraft:true,price:null,sellable:0,matrixSocial:'OFF_RESERVED'};}
function checkSuspension(i={}){const pre=prelude(i,validateSuspensionPolicy);if(pre.decision)return pre;if(!REASONS.includes(i.reasonCategory))return stop('invalid_suspension_reason');if(i.dataDeleted===true)return stop('suspension_must_retain_data');if(i.noticeSent!==true)return stop('suspension_notice_required');if(i.appealRightGranted!==true)return stop('appeal_right_required');const start=pt(i.startedAt);if(start===null||start>pre.now)return stop('invalid_started_at');const indefinite=i.endsAt===undefined||i.endsAt===null;if(indefinite&&!['legal','security'].includes(i.reasonCategory))return stop('indefinite_suspension_not_allowed');const end=indefinite?null:pt(i.endsAt);if(!indefinite&&(end===null||end<=start))return stop('invalid_ends_at');const derived={durationDays:indefinite?null:Math.ceil((end-start)/DAY),indefinite};if(!indefinite&&derived.durationDays>pre.policy.maxSuspensionDays&&i.reasonCategory!=='legal')return stop('suspension_exceeds_max_days');if(!indefinite&&end<=pre.now)return{ok:true,decision:'suspension_expired_restore_logic_only',derived,...baseOf(i)};return{ok:true,decision:'suspension_active_logic_only',derived,...baseOf(i)};}
module.exports={validateSuspensionPolicy,checkSuspension};
