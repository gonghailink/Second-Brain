'use strict';
/** membership_renewal_price_notice_check.js — 会员续费涨价通知判定（纯逻辑，图纸行:会员系统真接线）
 * 专管续费涨价通知：提前天数草案、涨幅派生、大涨须同意、免费档恒0不许偷涨。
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
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,renewalNoticeDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function baseOf(i){return{userId:i.userId,tier:i.tier,configIsDraft:true,charge:0,price:null,sellable:0,renewalNoticeDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function prelude(i,policyFn){const f=findForbidden(i);if(f)return stop('forbidden_field_present',{field:f});const p=policyFn(i.policy);if(!p.ok)return stop('policy_invalid',{errors:p.errors});if(typeof i.userId!=='string'||!i.userId.trim())return stop('user_id_required');const now=pt(i.now);if(now===null)return stop('invalid_now');const cells=i.caseCells||i.features||[];if(Array.isArray(cells))for(const c of cells){const fe=c&&typeof c==='object'?c.feature:c;if(RESERVED.includes(fe))return stop('platform_reserved_escalate',{feature:fe});}return{policy:p,now};}
function validateRenewalNoticePolicy(p={}){const e=[];if(p.silentIncreaseAllowed)e.push('price_increase_must_be_notified');const c={noticeDays:30,consentThresholdPct:20};if(p.noticeDays!==undefined){if(!Number.isInteger(p.noticeDays)||p.noticeDays<7||p.noticeDays>90)e.push('noticeDays_out_of_config_range');else c.noticeDays=p.noticeDays;}if(p.consentThresholdPct!==undefined){if(typeof p.consentThresholdPct!=='number'||p.consentThresholdPct<0||p.consentThresholdPct>100)e.push('consentThresholdPct_out_of_config_range');else c.consentThresholdPct=p.consentThresholdPct;}return{ok:e.length===0,errors:e,...c,configIsDraft:true,price:null,sellable:0,matrixSocial:'OFF_RESERVED'};}
function checkRenewalPriceNotice(i={}){const pre=prelude(i,validateRenewalNoticePolicy);if(pre.decision)return pre;for(const k of['oldPriceCents','newPriceCents'])if(!Number.isInteger(i[k])||i[k]<0)return stop(k+'_must_be_nonnegative_cents');if(i.tier==='free'&&(i.oldPriceCents!==0||i.newPriceCents!==0))return stop('free_tier_price_must_be_zero');const renew=pt(i.renewalAt);if(renew===null||renew<=pre.now)return stop('invalid_renewal_at');const pct=i.oldPriceCents===0?(i.newPriceCents===0?0:Infinity):Math.round((i.newPriceCents-i.oldPriceCents)/i.oldPriceCents*1000)/10;const derived={increasePct:pct===Infinity?null:pct,fromFreeToPaid:i.oldPriceCents===0&&i.newPriceCents>0};if(i.newPriceCents<=i.oldPriceCents)return{ok:true,decision:'no_price_increase_logic_only',derived,...baseOf(i)};const sent=pt(i.noticeSentAt);if(sent===null)return stop('price_increase_must_be_notified');if(renew-sent<pre.policy.noticeDays*DAY)return stop('price_notice_too_late');if((derived.fromFreeToPaid||pct>pre.policy.consentThresholdPct)&&i.userConsented!==true)return{ok:true,decision:'price_increase_needs_consent_logic_only',derived,...baseOf(i)};return{ok:true,decision:'price_increase_notified_logic_only',derived,...baseOf(i)};}
module.exports={validateRenewalNoticePolicy,checkRenewalPriceNotice};
