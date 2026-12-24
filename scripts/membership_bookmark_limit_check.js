'use strict';
/** membership_bookmark_limit_check.js — 会员书签上限判定（纯逻辑，图纸行:会员系统真接线）
 * 铁律：计数/时长/金额只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,bookmarkLimitDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,bookmarkLimitDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}
const TIERS=['free','entry','medium','advanced'];
function tierIdx(t){return TIERS.indexOf(t);}

function validateBookmarkLimitPolicy(p={}){const errors=[];
 if(p.unlimitedBookmarksAllowed)errors.push('bookmark_limit_required');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={limits:[100,1000,5000,20000]};
 if(p.limits!==undefined){if(!Array.isArray(p.limits)||p.limits.length!==4||p.limits.some(v=>!Number.isInteger(v)||v<0))errors.push('limits_out_of_config_range');else cfg.limits=p.limits;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,bookmarkLimitDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkBookmarkLimit(input={}){const g=gate(input);if(g)return g;
 const policy=validateBookmarkLimitPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 const now=parseTime(input.now);if(now===null)return stop('invalid_now');const base=baseOf(input);
 const idx=tierIdx(input.tier);if(idx<0)return stop('tier_invalid');
 const limit=policy.limits[idx];
 if(!Number.isInteger(input.usedCount)||input.usedCount<0)return stop('used_count_invalid');
 if(!Number.isInteger(input.addCount)||input.addCount<=0)return stop('add_count_invalid');
 if(input.usedCount+input.addCount>limit)return stop('bookmark_limit_exceeded',{derived:{limit,remaining:Math.max(0,limit-input.usedCount)}});
 const derived={limit,remainingAfter:limit-input.usedCount-input.addCount,usageRate:Math.round((input.usedCount+input.addCount)/limit*1000)/10};
 return{ok:true,decision:'bookmark_add_ready_logic_only',derived,...base};}
module.exports={validateBookmarkLimitPolicy,checkBookmarkLimit};
