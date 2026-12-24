'use strict';
/** membership_custom_title_check.js — 会员自定义称号判定（纯逻辑，图纸行:会员系统真接线）
 * 入门起、长度按档0/12/20/30、禁冒充官方。
 * 铁律：计数/时长/金额只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,customTitleDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,customTitleDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}
const TIERS=['free','entry','medium','advanced'];
function tierIdx(t){return TIERS.indexOf(t);}
function limitsPolicy(p,defaults,banKey){const errors=[];if(p[banKey])errors.push('limit_required');if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');const cfg={limits:defaults};if(p.limits!==undefined){if(!Array.isArray(p.limits)||p.limits.length!==4||p.limits.some(v=>!Number.isInteger(v)||v<0))errors.push('limits_out_of_config_range');else cfg.limits=p.limits;}return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,customTitleDelivered:false,matrixSocial:'OFF_RESERVED'};}
function countGate(input,policy,usedKey,addKey,exceedReason){const idx=tierIdx(input.tier);if(idx<0)return{err:stop('tier_invalid')};const limit=policy.limits[idx];if(!Number.isInteger(input[usedKey])||input[usedKey]<0)return{err:stop('used_count_invalid')};if(!Number.isInteger(input[addKey])||input[addKey]<=0)return{err:stop('add_count_invalid')};if(limit===0)return{err:stop('tier_not_entitled',{derived:{limit}})};if(input[usedKey]+input[addKey]>limit)return{err:stop(exceedReason,{derived:{limit,remaining:Math.max(0,limit-input[usedKey])}})};return{idx,limit,derived:{limit,remainingAfter:limit-input[usedKey]-input[addKey],usageRate:Math.round((input[usedKey]+input[addKey])/limit*1000)/10}};}
const MAX_LEN=[0,12,20,30];const OFFICIAL=['official','admin','官方','管理员','平台'];
function validateCustomTitlePolicy(p={}){return limitsPolicy(p,MAX_LEN,'unlimitedTitleLengthAllowed');}
function checkCustomTitle(input={}){const g=gate(input);if(g)return g;const policy=validateCustomTitlePolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});if(parseTime(input.now)===null)return stop('invalid_now');const idx=tierIdx(input.tier);if(idx<0)return stop('tier_invalid');const maxLength=policy.limits[idx];if(maxLength===0)return stop('tier_not_entitled');if(!isRealText(input.title))return stop('title_text_required');const len=[...input.title.trim()].length;if(len>maxLength)return stop('title_too_long',{derived:{maxLength,length:len}});if(OFFICIAL.some(w=>input.title.toLowerCase().includes(w)))return stop('official_impersonation_forbidden');return{ok:true,decision:'custom_title_ready_logic_only',derived:{maxLength,length:len,remaining:maxLength-len},...baseOf(input)};}
module.exports={validateCustomTitlePolicy,checkCustomTitle};

