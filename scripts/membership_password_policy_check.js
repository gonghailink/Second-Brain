'use strict';
/** membership_password_policy_check.js — 会员密码策略判定（纯逻辑，图纸行:会员系统真接线）
 * 铁律：计数/时长/金额只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,passwordPolicyDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,passwordPolicyDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}
const TIERS=['free','entry','medium','advanced'];
function tierIdx(t){return TIERS.indexOf(t);}

function validatePasswordPolicyPolicy(p={}){const errors=[];
 if(p.plaintextStorageAllowed)errors.push('password_policy_hash_storage_only');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={minLength:10,maxAgeDays:365,historyCount:5};
 if(p.minLength!==undefined){if(!Number.isInteger(p.minLength)||p.minLength<8||p.minLength>64)errors.push('minLength_out_of_config_range');else cfg.minLength=p.minLength;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,passwordPolicyDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkPasswordPolicy(input={}){const g=gate(input);if(g)return g;
 const policy=validatePasswordPolicyPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 const now=parseTime(input.now);if(now===null)return stop('invalid_now');const base=baseOf(input);
 if(tierIdx(input.tier)<0)return stop('tier_invalid');
 if(!Number.isInteger(input.length)||input.length<policy.minLength)return stop('password_too_short',{derived:{minLength:policy.minLength}});
 const classes=['hasUpper','hasLower','hasDigit','hasSymbol'].filter(k=>input[k]===true).length;
 if(classes<3)return stop('password_classes_insufficient',{derived:{classes,required:3}});
 if(input.breached===true)return stop('password_breached_rejected');
 if(input.reusedRecent===true)return stop('password_reuse_rejected');
 const score=Math.min(100,input.length*4+classes*10);
 const derived={classes,score,expiresAt:new Date(now+policy.maxAgeDays*24*3600*1000).toISOString(),historyCount:policy.historyCount,hashStorageOnly:true};
 return{ok:true,decision:'password_policy_ready_logic_only',derived,...base};}
module.exports={validatePasswordPolicyPolicy,checkPasswordPolicy};
