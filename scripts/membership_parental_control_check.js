'use strict';
/** membership_parental_control_check.js — 会员家长控制判定（纯逻辑，图纸行:会员系统真接线）
 * 铁律：计数/时长/金额只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,parentalControlDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,parentalControlDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}
const TIERS=['free','entry','medium','advanced'];

const BLOCKABLE=['adult','gambling','violence','social','shopping','games'];
function validateParentalControlPolicy(p={}){const errors=[];
 if(p.guardianConsentOptional)errors.push('parental_control_guardian_consent_required');
 if(p.childDataSaleAllowed)errors.push('parental_control_child_data_never_sold');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={maxDailyMinutes:240};
 if(p.maxDailyMinutes!==undefined){if(!Number.isInteger(p.maxDailyMinutes)||p.maxDailyMinutes<15||p.maxDailyMinutes>720)errors.push('maxDailyMinutes_out_of_config_range');else cfg.maxDailyMinutes=p.maxDailyMinutes;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,parentalControlDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkParentalControl(input={}){const g=gate(input);if(g)return g;
 const policy=validateParentalControlPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});const base=baseOf(input);
 if(typeof input.guardianId!=='string'||!input.guardianId.trim())return stop('guardian_required');
 if(input.guardianId===input.userId)return stop('guardian_must_differ_from_child');
 if(input.guardianConsent!==true)return stop('guardian_consent_required');
 if(!Number.isInteger(input.childAge)||input.childAge<0||input.childAge>=18)return stop('child_age_out_of_range');
 if(!Number.isInteger(input.dailyMinutes)||input.dailyMinutes<0||input.dailyMinutes>policy.maxDailyMinutes)return stop('daily_minutes_out_of_range');
 if(!Array.isArray(input.blockedCategories)||input.blockedCategories.some(c=>!BLOCKABLE.includes(c)))return stop('blocked_category_invalid');
 if(new Set(input.blockedCategories).size!==input.blockedCategories.length)return stop('duplicate_blocked_category');
 const derived={dailyMinutes:input.dailyMinutes,blockedCount:input.blockedCategories.length,childDataSold:false,matrixSocialForChild:'OFF_RESERVED'};
 return{ok:true,decision:'parental_control_ready_logic_only',derived,...base};}
module.exports={validateParentalControlPolicy,checkParentalControl};
