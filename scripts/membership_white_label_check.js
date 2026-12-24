'use strict';
/** membership_white_label_check.js — 会员白标品牌判定（纯逻辑，图纸行:会员系统真接线）
 * 专管白标品牌：高级档草案、品牌名须实文、Logo只认哈希、去平台标识只许高级。
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,whiteLabelDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,whiteLabelDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}
const TIERS=['free','entry','medium','advanced'];
function tierOk(t){return TIERS.includes(t);}

function validateWhiteLabelPolicy(p={}){const errors=[];
 if(p.removeAttributionOnFreeAllowed)errors.push('remove_attribution_advanced_only');
 if(p.impersonationAllowed)errors.push('brand_impersonation_never');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={maxBrandNameLength:40};
 if(p.maxBrandNameLength!==undefined){if(!Number.isInteger(p.maxBrandNameLength)||p.maxBrandNameLength<4||p.maxBrandNameLength>80)errors.push('maxBrandNameLength_out_of_config_range');else cfg.maxBrandNameLength=p.maxBrandNameLength;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,whiteLabelDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkWhiteLabel(input={}){const g=gate(input);if(g)return g;
 const policy=validateWhiteLabelPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 if(!tierOk(input.tier))return stop('tier_invalid');const base=baseOf(input);
 if(input.tier!=='advanced')return stop('white_label_advanced_tier_only_draft');
 if(!isRealText(input.brandName)||input.brandName.trim().length>policy.maxBrandNameLength)return stop('brand_name_invalid');
 if(/nexus\s*prime/i.test(input.brandName))return stop('brand_impersonation_never');
 if(!isHash(input.logoHash))return stop('logo_hash_required');
 if(typeof input.primaryColor!=='string'||!/^#[0-9a-fA-F]{6}$/.test(input.primaryColor))return stop('primary_color_invalid');
 const derived={brandNameLength:input.brandName.trim().length,attributionRemoved:input.removeAttribution===true};
 return{ok:true,decision:'white_label_ready_logic_only',derived,...base};}
module.exports={validateWhiteLabelPolicy,checkWhiteLabel};
