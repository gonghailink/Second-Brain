'use strict';
/** membership_switch_case_reopen_check.js — 会员开关结案重开判定（纯逻辑，图纸行:会员系统真接线）
 * 专管归档案凭新证据重开：无新证据不许重开、申请批准双人、重开次数上限草案。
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
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,switchCaseReopenDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function baseOf(i){return{userId:i.userId,tier:i.tier,configIsDraft:true,charge:0,price:null,sellable:0,switchCaseReopenDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function prelude(i,policyFn){const f=findForbidden(i);if(f)return stop('forbidden_field_present',{field:f});const p=policyFn(i.policy);if(!p.ok)return stop('policy_invalid',{errors:p.errors});if(typeof i.userId!=='string'||!i.userId.trim())return stop('user_id_required');const now=pt(i.now);if(now===null)return stop('invalid_now');const cells=i.caseCells||i.features||[];if(Array.isArray(cells))for(const c of cells){const fe=c&&typeof c==='object'?c.feature:c;if(RESERVED.includes(fe))return stop('platform_reserved_escalate',{feature:fe});}return{policy:p,now};}
function validateReopenPolicy(p={}){const e=[];if(p.reopenWithoutNewEvidence)e.push('reopen_requires_new_evidence');if(p.selfApproveAllowed)e.push('reopen_requires_two_people');const c={maxReopens:3};if(p.maxReopens!==undefined){if(!Number.isInteger(p.maxReopens)||p.maxReopens<1||p.maxReopens>10)e.push('maxReopens_out_of_config_range');else c.maxReopens=p.maxReopens;}return{ok:e.length===0,errors:e,...c,configIsDraft:true,price:null,sellable:0,matrixSocial:'OFF_RESERVED'};}
function checkCaseReopen(i={}){const pre=prelude(i,validateReopenPolicy);if(pre.decision)return pre;if(!i.caseId)return stop('case_id_required');if(i.archived!==true)return{ok:true,decision:'not_archived_no_reopen_logic_only',derived:{},...baseOf(i)};const closed=pt(i.closedAt);if(closed===null||closed>pre.now)return stop('invalid_closed_at');if(!real(i.reason))return stop('reopen_reason_must_be_real_text');if(!i.requestedBy||!i.approvedBy||i.requestedBy===i.approvedBy)return stop('reopen_requires_two_people');const old=new Set(i.archiveEvidenceHashes||[]);const fresh=i.newEvidenceHashes;if(!Array.isArray(fresh)||fresh.length===0)return stop('new_evidence_required');for(const h of fresh){if(!hashOk(h))return stop('evidence_hash_must_be_64hex');if(old.has(h))return stop('evidence_not_new');}if(new Set(fresh).size!==fresh.length)return stop('evidence_hash_duplicated');const prior=i.priorReopens===undefined?0:i.priorReopens;if(!Number.isInteger(prior)||prior<0)return stop('invalid_prior_reopens');if(prior>=pre.policy.maxReopens)return stop('reopen_limit_reached');return{ok:true,decision:'case_reopen_allowed_logic_only',derived:{newEvidenceCount:fresh.length,reopenNumber:prior+1,remainingReopens:pre.policy.maxReopens-prior-1},...baseOf(i)};}
module.exports={validateReopenPolicy,checkCaseReopen};
