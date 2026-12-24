'use strict';
/** membership_switch_prevention_action_check.js — 会员开关案预防措施判定（纯逻辑，图纸行:会员系统真接线）
 * 专管根因后预防措施：每项有责任人期限证据、逾期派生点名、全完成才许结案。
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
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,switchPreventionDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function baseOf(i){return{userId:i.userId,tier:i.tier,configIsDraft:true,charge:0,price:null,sellable:0,switchPreventionDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function prelude(i,policyFn){const f=findForbidden(i);if(f)return stop('forbidden_field_present',{field:f});const p=policyFn(i.policy);if(!p.ok)return stop('policy_invalid',{errors:p.errors});if(typeof i.userId!=='string'||!i.userId.trim())return stop('user_id_required');const now=pt(i.now);if(now===null)return stop('invalid_now');const cells=i.caseCells||i.features||[];if(Array.isArray(cells))for(const c of cells){const fe=c&&typeof c==='object'?c.feature:c;if(RESERVED.includes(fe))return stop('platform_reserved_escalate',{feature:fe});}return{policy:p,now};}
function validatePreventionPolicy(p={}){const e=[];if(p.closeWithOpenActions)e.push('cannot_close_with_open_prevention_actions');if(p.actionWithoutOwnerAllowed)e.push('prevention_action_requires_owner');return{ok:e.length===0,errors:e,configIsDraft:true,price:null,sellable:0,matrixSocial:'OFF_RESERVED'};}
function checkPreventionActions(i={}){const pre=prelude(i,validatePreventionPolicy);if(pre.decision)return pre;if(!i.caseId)return stop('case_id_required');const acts=i.actions;if(!Array.isArray(acts)||acts.length===0)return stop('prevention_actions_required');const ids=new Set();let done=0;const overdue=[],open=[];for(const a of acts){if(!a||!a.id||ids.has(a.id))return stop('prevention_action_id_unique_required');ids.add(a.id);if(!real(a.title)||!a.owner)return stop('prevention_action_requires_title_and_owner');const due=pt(a.dueAt);if(due===null)return stop('invalid_prevention_due_at');if(a.completedAt!==undefined&&a.completedAt!==null){const c=pt(a.completedAt);if(c===null||c>pre.now)return stop('invalid_prevention_completed_at');if(!hashOk(a.evidenceHash))return stop('completed_action_requires_evidence_hash');done++;}else{open.push(a.id);if(due<pre.now)overdue.push(a.id);}}const derived={total:acts.length,done,open,overdue,completionPct:Math.round(done/acts.length*1000)/10};if(i.requestClose===true&&open.length>0)return stop('cannot_close_with_open_prevention_actions',{derived});return{ok:true,decision:open.length===0?'prevention_all_done_logic_only':overdue.length?'prevention_overdue_logic_only':'prevention_in_progress_logic_only',derived,...baseOf(i)};}
module.exports={validatePreventionPolicy,checkPreventionActions};
