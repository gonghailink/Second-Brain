'use strict';
/** membership_spam_filter_check.js — 会员垃圾过滤判定（纯逻辑，图纸行:会员系统真接线）
 * 铁律：计数/时长/金额只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,spamFilterDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,spamFilterDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}
const TIERS=['free','entry','medium','advanced'];

function validateSpamFilterPolicy(p={}){const errors=[];
 if(p.autoDeleteAllowed)errors.push('spam_filter_quarantine_not_delete');
 if(p.senderBlacklistWithoutAppeal)errors.push('spam_filter_appeal_must_stay');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={maxFalsePositivePercent:1};
 if(p.maxFalsePositivePercent!==undefined){if(typeof p.maxFalsePositivePercent!=='number'||p.maxFalsePositivePercent<0||p.maxFalsePositivePercent>10)errors.push('maxFalsePositivePercent_out_of_config_range');else cfg.maxFalsePositivePercent=p.maxFalsePositivePercent;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,spamFilterDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkSpamFilter(input={}){const g=gate(input);if(g)return g;
 const policy=validateSpamFilterPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});const base=baseOf(input);
 for(const k of['scanned','flagged','falsePositives']){if(!Number.isInteger(input[k])||input[k]<0)return stop(k+'_invalid');}
 if(input.scanned===0)return stop('scanned_must_be_positive');
 if(input.flagged>input.scanned)return stop('flagged_over_scanned');
 if(input.falsePositives>input.flagged)return stop('false_positives_over_flagged');
 const fpRate=Math.round(input.falsePositives/input.scanned*10000)/100;
 if(fpRate>policy.maxFalsePositivePercent)return stop('false_positive_rate_too_high',{fpRate});
 const derived={spamRatePercent:Math.round(input.flagged/input.scanned*10000)/100,falsePositivePercent:fpRate,quarantined:input.flagged-input.falsePositives,deleted:0};
 return{ok:true,decision:'spam_filter_ready_logic_only',derived,...base};}
module.exports={validateSpamFilterPolicy,checkSpamFilter};
