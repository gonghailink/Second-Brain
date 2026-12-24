'use strict';
/** membership_approval_workflow_check.js — 会员审批流判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 专管敏感操作审批：双人审批、申请批准分离、超时草案、驳回须事由。
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,approvalWorkflowDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,approvalWorkflowDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}

function validateApprovalWorkflowPolicy(p={}){const errors=[];
 if(p.selfApprovalAllowed)errors.push('approval_no_self_approval');
 if(p.singleApproverAllowed)errors.push('approval_requires_two_approvers');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={timeoutDays:7,requiredApprovals:2};
 if(p.timeoutDays!==undefined){if(!Number.isInteger(p.timeoutDays)||p.timeoutDays<1||p.timeoutDays>90)errors.push('timeoutDays_out_of_config_range');else cfg.timeoutDays=p.timeoutDays;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,approvalWorkflowDelivered:false,matrixSocial:'OFF_RESERVED'};}
function checkApprovalWorkflow(input={}){const g=gate(input);if(g)return g;
 const policy=validateApprovalWorkflowPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 const now=parseTime(input.now);if(now===null)return stop('invalid_now');const base=baseOf(input);
 if(!isRealText(input.action))return stop('action_required');
 if(!Array.isArray(input.approvals))return stop('approvals_required');
 if(input.approvals.includes(input.userId))return stop('approval_no_self_approval');
 if(new Set(input.approvals).size!==input.approvals.length)return stop('approvals_duplicated');
 const submittedAt=parseTime(input.submittedAt);if(submittedAt===null||submittedAt>now)return stop('submitted_at_invalid');
 const ageDays=Math.floor((now-submittedAt)/(24*3600*1000));
 if(ageDays>policy.timeoutDays)return stop('approval_timed_out');
 const derived={approvalCount:input.approvals.length,remaining:Math.max(0,policy.requiredApprovals-input.approvals.length),ageDays};
 if(input.approvals.length>=policy.requiredApprovals)return{ok:true,decision:'approval_passed_logic_only',derived,...base};
 return{ok:true,decision:'approval_pending_logic_only',derived,...base};}
module.exports={validateApprovalWorkflowPolicy,checkApprovalWorkflow};
