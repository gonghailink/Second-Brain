'use strict';
/** membership_identity_verification_check.js — 会员身份核验判定：核验方式白名单、只存哈希不存原件、有效期与尝试上限草案（纯逻辑，图纸行:会员系统真接线）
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
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,identityVerificationDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function baseOf(i){return{userId:i.userId,tier:i.tier,configIsDraft:true,charge:0,price:null,sellable:0,identityVerificationDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function prelude(i,policyFn){const f=findForbidden(i);if(f)return stop('forbidden_field_present',{field:f});const p=policyFn(i.policy);if(!p.ok)return stop('policy_invalid',{errors:p.errors});if(typeof i.userId!=='string'||!i.userId.trim())return stop('user_id_required');const now=pt(i.now);if(now===null)return stop('invalid_now');const cells=i.caseCells||i.features||[];if(Array.isArray(cells))for(const c of cells){const fe=c&&typeof c==='object'?c.feature:c;if(RESERVED.includes(fe))return stop('platform_reserved_escalate',{feature:fe});}return{policy:p,now};}

const METHODS=['email','document','liveness'];
function validateIdentityPolicy(p={}){const e=[];if(p.storeRawDocumentAllowed)e.push('raw_document_must_not_be_stored');const c={validDays:365,maxAttempts:5};if(p.validDays!==undefined){if(!Number.isInteger(p.validDays)||p.validDays<30||p.validDays>1095)e.push('validDays_out_of_config_range');else c.validDays=p.validDays;}if(p.maxAttempts!==undefined){if(!Number.isInteger(p.maxAttempts)||p.maxAttempts<1||p.maxAttempts>10)e.push('maxAttempts_out_of_config_range');else c.maxAttempts=p.maxAttempts;}return{ok:e.length===0,errors:e,...c,configIsDraft:true,price:null,sellable:0,matrixSocial:'OFF_RESERVED'};}
function checkIdentityVerification(i={}){const pre=prelude(i,validateIdentityPolicy);if(pre.decision)return pre;if(!METHODS.includes(i.method))return stop('invalid_verification_method');if(i.method!=='email'&&!hashOk(i.documentHash))return stop('document_hash_required');if(!Number.isInteger(i.attempts)||i.attempts<0)return stop('attempts_must_be_nonnegative');if(i.attempts>=pre.policy.maxAttempts&&i.verified!==true)return{ok:true,decision:'verification_attempts_exhausted_logic_only',derived:{attempts:i.attempts},...baseOf(i)};if(i.verified!==true)return{ok:true,decision:'verification_pending_logic_only',derived:{attempts:i.attempts},...baseOf(i)};const at=pt(i.verifiedAt);if(at===null||at>pre.now)return stop('invalid_verified_at');const derived={ageDays:Math.floor((pre.now-at)/DAY),attempts:i.attempts};if(derived.ageDays>pre.policy.validDays)return{ok:true,decision:'reverification_needed_logic_only',derived,...baseOf(i)};return{ok:true,decision:'identity_verified_logic_only',derived,...baseOf(i)};}
module.exports={validateIdentityPolicy,checkIdentityVerification};
