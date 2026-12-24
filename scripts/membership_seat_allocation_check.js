'use strict';
/** membership_seat_allocation_check.js — 会员席位分配判定
 * （纯逻辑，图纸行:会员系统真接线）
 * 铁律：计数/金额/时长只认派生；草案配置 configIsDraft 不冒充承诺；
 * 平台保留开关 matrix_social 出现即升级停，含管理员 OFF_RESERVED；
 * 凭证字段递归拒绝只报字段名不回显；纯逻辑不真执行不落库不收费，
 * price=null、sellable=0，真数仍会员0/15，对版≠已真接线。 */
const RESERVED_FEATURES=['matrix_social'];
const PLACEHOLDERS=['todo','tbd','n/a','unknown','待定','未知','无'];
const FORBIDDEN_FIELDS=['apiKey','api_key','keyValue','password','secret','token','authorization','bearer','credential','privateKey','seedPhrase','cookie','sessionId','cardNumber','cvv'];
function findForbidden(v,seen=new Set()){if(!v||typeof v!=='object'||seen.has(v))return null;seen.add(v);for(const[k,val]of Object.entries(v)){if(FORBIDDEN_FIELDS.includes(k))return k;const hit=findForbidden(val,seen);if(hit)return hit;}return null;}
function stop(reason,extra){return{ok:false,decision:'stop',reason,charge:0,price:null,sellable:0,seatAllocationDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED',...(extra||{})};}
function parseTime(v){if(typeof v!=='string')return null;const t=Date.parse(v);return Number.isNaN(t)?null:t;}
function isRealText(v){return typeof v==='string'&&v.trim().length>=4&&!PLACEHOLDERS.includes(v.trim().toLowerCase());}
function baseOf(input){return{userId:input.userId,tier:input.tier,configIsDraft:true,charge:0,price:null,sellable:0,seatAllocationDelivered:false,flipsTrueNumber:false,dataRetained:true,matrixSocial:'OFF_RESERVED'};}
function gate(input){const f=findForbidden(input);if(f)return stop('forbidden_field_present',{field:f});if(typeof input.userId!=='string'||!input.userId.trim())return stop('user_id_required');if(RESERVED_FEATURES.includes(input.feature))return stop('platform_reserved_escalate',{feature:input.feature});return null;}

function validateSeatAllocationPolicy(p={}){
  const errors=[];
  if(p.freeTierSeats) errors.push('seat_counts_draft_configurable');
  if(p.silentKick) errors.push('no_silent_kick');
  if(p.reservedMayReadOn) errors.push('platform_reserved_must_read_off');
  const cfg={mediumSeats:2};
  if(p.mediumSeats!==undefined){
    if(!Number.isInteger(p.mediumSeats)||p.mediumSeats<0||p.mediumSeats>50) errors.push('mediumSeats_out_of_config_range');
    else cfg.mediumSeats=p.mediumSeats;
  }
  return {ok:errors.length===0,errors,...cfg,configIsDraft:true,price:null,sellable:0,seatAllocationDelivered:false,matrixSocial:'OFF_RESERVED'};
}
function checkSeatAllocation(input={}){
  const g=gate(input); if(g) return g;
  const policy=validateSeatAllocationPolicy(input.policy);
  if(!policy.ok) return stop('policy_invalid',{errors:policy.errors});
  const now=parseTime(input.now); if(now===null) return stop('invalid_now');
  const base=baseOf(input);

  const caps={free:0,entry:0,medium:policy.mediumSeats,advanced:5};
  if(!(input.tier in caps)) return stop('unknown_tier');
  if(!Array.isArray(input.memberIds)) return stop('member_ids_required');
  const uniq=[...new Set(input.memberIds)];
  if(uniq.length!==input.memberIds.length) return stop('duplicate_member');
  if(uniq.includes(input.userId)) return stop('owner_not_counted_as_seat');
  const derived={seatCap:caps[input.tier],seatsUsed:uniq.length,seatsLeft:Math.max(0,caps[input.tier]-uniq.length)};
  if(uniq.length>caps[input.tier]) return stop('seat_cap_exceeded',{derived});
  return {ok:true,decision:'seat_allocation_within_cap_logic_only',derived,...base};
}
module.exports={validateSeatAllocationPolicy,checkSeatAllocation};
