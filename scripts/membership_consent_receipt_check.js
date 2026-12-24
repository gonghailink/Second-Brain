'use strict';
/** membership_consent_receipt_check.js — 会员同意回执判定（纯逻辑，图纸行:会员系统真接线）
 * 专管同意回执：逐目的授权/拒绝、版本时刻、撤回须传播、必需目的不许冒充可选。
 * 铁律：平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 计数/时长/金额只认派生；草案配置 configIsDraft 不冒充承诺；
 * 凭证字段递归拒绝只报字段名；纯逻辑不落库不真执行，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv'];
function findForbidden(v,s=new Set()){if(!v||typeof v!=='object'||s.has(v))return null;s.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN.includes(k))return k;const h=findForbidden(val,s);if(h)return h;}return null;}
function pt(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function real(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function hashOk(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
const DAY=24*3600*1000;
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,consentReceiptDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function baseOf(i){return{userId:i.userId,tier:i.tier,configIsDraft:true,charge:0,price:null,sellable:0,consentReceiptDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function prelude(i,policyFn){const f=findForbidden(i);if(f)return stop('forbidden_field_present',{field:f});const p=policyFn(i.policy);if(!p.ok)return stop('policy_invalid',{errors:p.errors});if(typeof i.userId!=='string'||!i.userId.trim())return stop('user_id_required');const now=pt(i.now);if(now===null)return stop('invalid_now');const cells=i.caseCells||i.features||[];if(Array.isArray(cells))for(const c of cells){const fe=c&&typeof c==='object'?c.feature:c;if(RESERVED.includes(fe))return stop('platform_reserved_escalate',{feature:fe});}return{policy:p,now};}
function validateConsentPolicy(p={}){const e=[];if(p.bundledConsentAllowed)e.push('consent_must_be_per_purpose');if(p.withdrawalIgnored)e.push('withdrawal_must_propagate');return{ok:e.length===0,errors:e,configIsDraft:true,price:null,sellable:0,matrixSocial:'OFF_RESERVED'};}
function checkConsentReceipt(i={}){const pre=prelude(i,validateConsentPolicy);if(pre.decision)return pre;if(!real(i.policyVersion))return stop('consent_policy_version_required');const at=pt(i.capturedAt);if(at===null||at>pre.now)return stop('invalid_consent_captured_at');const ps=i.purposes;if(!Array.isArray(ps)||ps.length===0)return stop('consent_purposes_required');const seen=new Set();let granted=0,denied=0;for(const p of ps){if(!p||!real(p.purpose)||seen.has(p.purpose))return stop('consent_purpose_unique_real_required');seen.add(p.purpose);if(typeof p.granted!=='boolean')return stop('consent_granted_must_be_boolean');if(p.essential===true&&p.granted===false)return stop('essential_purpose_cannot_be_denied_here');if(p.granted)granted++;else denied++;}if(i.withdrawnAt){const w=pt(i.withdrawnAt);if(w===null||w<at||w>pre.now)return stop('invalid_consent_withdrawn_at');if(i.withdrawalPropagated!==true)return stop('withdrawal_must_propagate');return{ok:true,decision:'consent_withdrawn_propagated_logic_only',derived:{granted,denied},...baseOf(i)};}return{ok:true,decision:'consent_receipt_recorded_logic_only',derived:{granted,denied,purposeCount:ps.length},...baseOf(i)};}
module.exports={validateConsentPolicy,checkConsentReceipt};
