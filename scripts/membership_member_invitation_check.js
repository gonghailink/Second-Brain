'use strict';
/** membership_member_invitation_check.js — 会员成员邀请判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 专管团队成员邀请：席位上限、邀请过期草案、不可邀自己、邮箱哈希防明文。
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停（含管理员 OFF_RESERVED）；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv','recoveryCode','otpCode','verificationCode'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const h=findForbidden(val,seen);if(h)return h;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,memberInvitationDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function isHash(v){return typeof v==='string'&&/^[0-9a-f]{64}$/.test(v);}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,memberInvitationDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}

function validateMemberInvitationPolicy(p={}){const errors=[];
 if(p.plainEmailAllowed)errors.push('member_invitation_email_hash_only');
 if(p.neverExpiresAllowed)errors.push('member_invitation_must_expire');
 if(p.reservedMayReadOn)errors.push('platform_reserved_must_read_off');
 const cfg={expireDays:7};
 if(p.expireDays!==undefined){if(!Number.isInteger(p.expireDays)||p.expireDays<1||p.expireDays>90)errors.push('expireDays_out_of_config_range');else cfg.expireDays=p.expireDays;}
 return{ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,memberInvitationDelivered:false,matrixSocial:'OFF_RESERVED'};}
const SEATS={free:0,entry:0,medium:2,advanced:5};
function checkMemberInvitation(input={}){const g=gate(input);if(g)return g;
 const policy=validateMemberInvitationPolicy(input.policy);if(!policy.ok)return stop('policy_invalid',{errors:policy.errors});
 const now=parseTime(input.now);if(now===null)return stop('invalid_now');const base=baseOf(input);
 const seats=SEATS[input.tier];if(seats===undefined)return stop('tier_invalid');
 if(seats===0)return stop('member_invitation_requires_medium_or_above');
 if(!isHash(input.inviteeEmailHash))return stop('invitee_email_hash_required');
 if(input.inviteeEmailHash===input.inviterEmailHash)return stop('cannot_invite_self');
 if(!Number.isInteger(input.currentMembers)||input.currentMembers<0)return stop('current_members_invalid');
 if(!Number.isInteger(input.pendingInvites)||input.pendingInvites<0)return stop('pending_invites_invalid');
 if(input.currentMembers+input.pendingInvites>=seats)return stop('seat_cap_reached');
 const derived={seats,remainingSeats:seats-input.currentMembers-input.pendingInvites-1,expiresAt:new Date(now+policy.expireDays*24*3600*1000).toISOString()};
 return{ok:true,decision:'member_invitation_ready_logic_only',derived,...base};}
module.exports={validateMemberInvitationPolicy,checkMemberInvitation,SEATS};
