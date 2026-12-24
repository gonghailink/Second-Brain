'use strict';
/** membership_watermark_check.js — 会员水印判定（纯逻辑，图纸行:会员系统真接线）
 * 铁律：计数/时长/金额只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,watermarkDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,watermarkDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}
const TIERS=['free','entry','medium','advanced'];

function validateWatermarkPolicy(p={}){const errors=[];
 if(p.impersonationAllowed)errors.push('watermark_no_impersonation');
 if(p.invisibleTrackingAllowed)errors.push('watermark_no_invisible_tracking');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={minOpacity:10,maxOpacity:50};
 if(p.minOpacity!==undefined){if(!Number.isInteger(p.minOpacity)||p.minOpacity<1||p.minOpacity>90)errors.push('minOpacity_out_of_config_range');else cfg.minOpacity=p.minOpacity;}
 if(p.maxOpacity!==undefined){if(!Number.isInteger(p.maxOpacity)||p.maxOpacity<10||p.maxOpacity>100)errors.push('maxOpacity_out_of_config_range');else cfg.maxOpacity=p.maxOpacity;}
 if(cfg.minOpacity>cfg.maxOpacity)errors.push('opacity_range_inverted');
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,watermarkDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkWatermark(input={}){const g=gate(input);if(g)return g;
 const policy=validateWatermarkPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});const base=baseOf(input);
 if(!TIERS.includes(input.tier))return stop('tier_invalid');
 if(input.custom===true&&input.tier==='free')return stop('custom_watermark_entry_tier_required');
 if(!isRealText(input.watermarkText))return stop('watermark_text_required');
 if(/nexus\s*prime/i.test(input.watermarkText)&&input.custom===true)return stop('watermark_no_impersonation');
 if(!isHash(input.contentHash))return stop('content_hash_required');
 if(!Number.isInteger(input.opacity)||input.opacity<policy.minOpacity||input.opacity>policy.maxOpacity)return stop('opacity_out_of_range');
 const derived={opacity:input.opacity,custom:input.custom===true,visible:true,contentHashPrefix:input.contentHash.slice(0,8)};
 return{ok:true,decision:'watermark_ready_logic_only',derived,...base};}
module.exports={validateWatermarkPolicy,checkWatermark};
