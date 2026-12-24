'use strict';
/** membership_minor_guardian_check.js — 会员未成年监护判定：最低年龄草案、监护人同意、付费须监护人付款（纯逻辑，图纸行:会员系统真接线）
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
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,minorGuardianDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function baseOf(i){return{userId:i.userId,tier:i.tier,configIsDraft:true,charge:0,price:null,sellable:0,minorGuardianDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function prelude(i,policyFn){const f=findForbidden(i);if(f)return stop('forbidden_field_present',{field:f});const p=policyFn(i.policy);if(!p.ok)return stop('policy_invalid',{errors:p.errors});if(typeof i.userId!=='string'||!i.userId.trim())return stop('user_id_required');const now=pt(i.now);if(now===null)return stop('invalid_now');const cells=i.caseCells||i.features||[];if(Array.isArray(cells))for(const c of cells){const fe=c&&typeof c==='object'?c.feature:c;if(RESERVED.includes(fe))return stop('platform_reserved_escalate',{feature:fe});}return{policy:p,now};}

const RELATIONS=['parent','legal_guardian'];
function validateMinorPolicy(p={}){const e=[];if(p.minorSelfPayAllowed)e.push('minor_must_not_self_pay');const c={minAge:13,adultAge:18};if(p.minAge!==undefined){if(!Number.isInteger(p.minAge)||p.minAge<6||p.minAge>17)e.push('minAge_out_of_config_range');else c.minAge=p.minAge;}if(p.adultAge!==undefined){if(!Number.isInteger(p.adultAge)||p.adultAge<16||p.adultAge>21)e.push('adultAge_out_of_config_range');else c.adultAge=p.adultAge;}if(c.minAge>=c.adultAge)e.push('min_age_must_be_below_adult_age');return{ok:e.length===0,errors:e,...c,configIsDraft:true,price:null,sellable:0,matrixSocial:'OFF_RESERVED'};}
function checkMinorGuardian(i={}){const pre=prelude(i,validateMinorPolicy);if(pre.decision)return pre;if(!Number.isInteger(i.ageYears)||i.ageYears<0||i.ageYears>120)return stop('invalid_age_years');const derived={isMinor:i.ageYears<pre.policy.adultAge};if(!derived.isMinor)return{ok:true,decision:'adult_no_guardian_needed_logic_only',derived,...baseOf(i)};if(i.ageYears<pre.policy.minAge)return{ok:true,decision:'below_minimum_age_logic_only',derived,...baseOf(i)};if(i.guardianConsent!==true)return stop('guardian_consent_required');if(!RELATIONS.includes(i.guardianRelation))return stop('invalid_guardian_relation');if(pt(i.consentAt)===null||pt(i.consentAt)>pre.now)return stop('invalid_consent_at');if(i.tier&&i.tier!=='free'&&i.guardianPayer!==true)return stop('paid_tier_requires_guardian_payer');return{ok:true,decision:'minor_with_guardian_consent_logic_only',derived,...baseOf(i)};}
module.exports={validateMinorPolicy,checkMinorGuardian};
