'use strict';
/** membership_price_lock_check.js — 会员价格锁定判定（纯逻辑，图纸行:会员系统真接线）
 * 专管价格锁定：锁价整数分、锁期内不许涨、到期续费须提前通知、免费档恒0。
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
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,priceLockDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function baseOf(i){return{userId:i.userId,tier:i.tier,configIsDraft:true,charge:0,price:null,sellable:0,priceLockDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function prelude(i,policyFn){const f=findForbidden(i);if(f)return stop('forbidden_field_present',{field:f});const p=policyFn(i.policy);if(!p.ok)return stop('policy_invalid',{errors:p.errors});if(typeof i.userId!=='string'||!i.userId.trim())return stop('user_id_required');const now=pt(i.now);if(now===null)return stop('invalid_now');const cells=i.caseCells||i.features||[];if(Array.isArray(cells))for(const c of cells){const fe=c&&typeof c==='object'?c.feature:c;if(RESERVED.includes(fe))return stop('platform_reserved_escalate',{feature:fe});}return{policy:p,now};}
function validatePriceLockPolicy(p={}){const e=[];if(p.increaseDuringLockAllowed)e.push('no_increase_during_price_lock');const c={noticeDays:30};if(p.noticeDays!==undefined){if(!Number.isInteger(p.noticeDays)||p.noticeDays<7||p.noticeDays>90)e.push('noticeDays_out_of_config_range');else c.noticeDays=p.noticeDays;}return{ok:e.length===0,errors:e,...c,configIsDraft:true,price:null,sellable:0,matrixSocial:'OFF_RESERVED'};}
function checkPriceLock(i={}){const pre=prelude(i,validatePriceLockPolicy);if(pre.decision)return pre;if(!Number.isInteger(i.lockedPriceCents)||i.lockedPriceCents<0)return stop('locked_price_must_be_nonnegative_cents');if(i.tier==='free'&&i.lockedPriceCents!==0)return stop('free_tier_price_must_be_zero');const start=pt(i.lockStartsAt),end=pt(i.lockEndsAt);if(start===null||end===null||end<=start)return stop('invalid_price_lock_window');if(i.proposedPriceCents!==undefined){if(!Number.isInteger(i.proposedPriceCents)||i.proposedPriceCents<0)return stop('proposed_price_must_be_nonnegative_cents');if(pre.now<end&&i.proposedPriceCents>i.lockedPriceCents)return stop('no_increase_during_price_lock');}const noticeBy=end-pre.policy.noticeDays*DAY;return{ok:true,decision:pre.now<end?'price_locked_logic_only':'price_lock_expired_logic_only',derived:{lockedPriceCents:i.lockedPriceCents,lockEndsAt:new Date(end).toISOString(),renewalNoticeBy:new Date(noticeBy).toISOString(),noticeDue:pre.now>=noticeBy&&pre.now<end},...baseOf(i)};}
module.exports={validatePriceLockPolicy,checkPriceLock};
