'use strict';
/** membership_switch_appeal_check.js — 会员开关案申诉判定（纯逻辑，图纸行:会员系统真接线）
 * 专管用户对开关案判定申诉：期限草案、理由实文、复核人独立于原判定人、推翻须触发补偿复核。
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
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,switchAppealDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function baseOf(i){return{userId:i.userId,tier:i.tier,configIsDraft:true,charge:0,price:null,sellable:0,switchAppealDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function prelude(i,policyFn){const f=findForbidden(i);if(f)return stop('forbidden_field_present',{field:f});const p=policyFn(i.policy);if(!p.ok)return stop('policy_invalid',{errors:p.errors});if(typeof i.userId!=='string'||!i.userId.trim())return stop('user_id_required');const now=pt(i.now);if(now===null)return stop('invalid_now');const cells=i.caseCells||i.features||[];if(Array.isArray(cells))for(const c of cells){const fe=c&&typeof c==='object'?c.feature:c;if(RESERVED.includes(fe))return stop('platform_reserved_escalate',{feature:fe});}return{policy:p,now};}
function validateAppealPolicy(p={}){const e=[];if(p.sameReviewerAllowed)e.push('appeal_reviewer_must_be_independent');if(p.appealFeeCharged)e.push('appeal_must_be_free');const c={windowDays:30};if(p.windowDays!==undefined){if(!Number.isInteger(p.windowDays)||p.windowDays<7||p.windowDays>180)e.push('windowDays_out_of_config_range');else c.windowDays=p.windowDays;}return{ok:e.length===0,errors:e,...c,configIsDraft:true,price:null,sellable:0,matrixSocial:'OFF_RESERVED'};}
function checkSwitchAppeal(i={}){const pre=prelude(i,validateAppealPolicy);if(pre.decision)return pre;if(!i.caseId)return stop('case_id_required');const decided=pt(i.decidedAt);if(decided===null||decided>pre.now)return stop('invalid_decided_at');if(!real(i.grounds))return stop('appeal_grounds_must_be_real_text');if(!i.originalDecider||!i.reviewer||i.originalDecider===i.reviewer)return stop('appeal_reviewer_must_be_independent');const ageDays=Math.floor((pre.now-decided)/DAY);if(ageDays>pre.policy.windowDays)return{ok:true,decision:'appeal_window_expired_logic_only',derived:{ageDays,windowDays:pre.policy.windowDays},...baseOf(i)};if(i.outcome===undefined)return{ok:true,decision:'appeal_pending_review_logic_only',derived:{ageDays},...baseOf(i)};if(!['upheld','overturned'].includes(i.outcome))return stop('invalid_appeal_outcome');if(i.outcome==='overturned'&&i.compensationReviewOpened!==true)return stop('overturn_requires_compensation_review');return{ok:true,decision:i.outcome==='overturned'?'appeal_overturned_logic_only':'appeal_upheld_logic_only',derived:{ageDays,outcome:i.outcome},...baseOf(i)};}
module.exports={validateAppealPolicy,checkSwitchAppeal};
