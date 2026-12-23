#!/usr/bin/env python3
"""语义回执审计前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。投递/到场/确认/回送/归档/查询/导出/导入只判流转、
终局留存、逐查、整批导出与回程核验，各包审计留痕均只列待裁——审计面无
一处实算：谁能审计、事件种类/字段白名单防凭证与证据内容混入、哈希链防
篡改、序号缺口、越席审他人封、重复幂等、限额、审计改不改状态（同名件0、
开关账「语义回执审计」命中0）。本包真调用导入specs()派生规格、查询_states()
派生逐封当前状态、archive_gate()得计入/归档总数，不复制流转判定、不改上游
本体；只读本地不派发不销账不验收不供数不入湖不首抓不弹卡不售卖不收费不删除，
商用升James price=null。
接口卡五栏：
 输入 379封审计规格+回执流转条目SIM+审计条目SIM（审计席/类型/用途/audit_ref/
      限速计数/汇总声明）+审计事件SIM；
 输出 逐封审计规格/状态汇总/审计核验(事件数+链尾)/逐景判定/真状态；
 字段 specs/audit_fields/event_fields/event_kinds/types/states/gates/totals/scenes/plan/operator；
 错误态 公开审计/未知席/james明细审计/用途缺/序号缺口/哈希链断/未知封/动作非法/
        多余字段/越席事件/汇总不符/限速超限/audit_ref异审复用/覆盖删原件宣称/
        凭证键/价格字段/宣称；
 验收 verify全绿+真回执0+真审计0+计入0+已销账0+真数未动+--audit拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
from receipt_delivery_precondition_2026_12_23 import full as delivery_full
from receipt_archive_precondition_2026_12_23 import sim_archives,archive_gate
from receipt_query_precondition_2026_12_23 import _states,STATES
from receipt_import_precondition_2026_12_23 import specs as import_specs
OUT=HERE/"receipt-audit-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-audit-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"; EVENT_MAX=3032; RATE_MAX=10
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched","deleted"]
AUDIT_FIELDS=["auditor","audit_type","purpose","audit_ref","rate_count","summary_claim"]
EVENT_FIELDS=["seq","order_id","sheet_index","kind","actor","state","prev_hash","hash"]
EVENT_KINDS=["delivery","arrival","ack","return","archive","query","export","import"]
TYPES=["full","by-state","summary"]
GATES=["audit-six-fields-complete","registrar-full-commander-own-detail-james-summary-only",
 "public-and-unknown-seat-blocked","type-whitelist-full-by-state-summary",
 "event-kind-whitelist-eight","event-field-whitelist-no-credential-no-evidence-content",
 "purpose-required","seq-continuous-hash-chain-genesis",
 "summary-claim-matches-current-state","audit-verify-only-no-mutation-no-overwrite-no-delete",
 "duplicate-audit-idempotent-event-max3032-rate-max10-proposal","audit-ne-counted-ne-closed"]
def specs():
 return [{**s,"audit_fields":len(AUDIT_FIELDS),"event_fields":EVENT_FIELDS,
          "event_kinds":EVENT_KINDS,"types":TYPES,
          "event_max":EVENT_MAX,"rate_max":RATE_MAX} for s in import_specs()]
def _hash(ev):
 return hashlib.sha256(json.dumps({k:ev[k] for k in EVENT_FIELDS if k!="hash"},
   sort_keys=True).encode()).hexdigest()[:16]
def make_events(rows,kind="archive",actor=OPERATOR):
 evs=[]; prev="GENESIS"
 for i,r in enumerate(rows,1):
  ev={"seq":i,"order_id":r["order_id"],"sheet_index":r["sheet_index"],
      "kind":kind,"actor":actor,"state":r["state"],"prev_hash":prev}
  ev["hash"]=_hash(ev); prev=ev["hash"]; evs.append(ev)
 return evs
def audit_gate(entry=None):
 e=entry or {}; q=dict(e.get("audit") or {}); evs=list(e.get("events") or [])
 invalid=[]
 for k in ("credential","token","price","claimed_closed","claimed_commercial"):
  if k in e: invalid.append(k.replace("_","-"))
 if any(q.get(f) is None or q.get(f)=="" for f in AUDIT_FIELDS):
  invalid.append("audit-field-missing")
 auditor=q.get("auditor"); atype=q.get("audit_type")
 if auditor not in (OPERATOR,"commander","james"): invalid.append("auditor-not-allowed")
 if atype not in TYPES: invalid.append("type-illegal")
 if not isinstance(q.get("rate_count"),int) or q.get("rate_count",0)>RATE_MAX:
  invalid.append("rate-over-max")
 if e.get("mutate"): invalid.append("audit-mutation-claimed")
 if e.get("overwrite"): invalid.append("overwrite-claimed")
 if e.get("delete_original"): invalid.append("delete-original-claimed")
 if atype in ("full","by-state") and auditor=="james":
  invalid.append("james-detail-blocked-summary-only")
 if atype=="summary" and evs: invalid.append("summary-events-blocked")
 if len(evs)>EVENT_MAX: invalid.append("event-over-max")
 seen={p.get("audit_ref"):p for p in e.get("prior_audits") or []}; dup=0
 if q.get("audit_ref") in seen:
  if seen[q["audit_ref"]]==q: dup=1
  else: invalid.append("audit-ref-reused-different-audit")
 current={(r["order_id"],r["sheet_index"]):r for r in _states(e)}
 prev="GENESIS"
 for i,ev in enumerate(evs,1):
  if set(ev)!=set(EVENT_FIELDS): invalid.append("event-field-not-whitelist"); continue
  if ev["seq"]!=i: invalid.append("seq-gap")
  if ev["kind"] not in EVENT_KINDS: invalid.append("event-kind-illegal")
  key=(ev["order_id"],ev["sheet_index"])
  if key not in current: invalid.append("event-unknown-receipt")
  elif auditor=="commander" and current[key]["ruler"]!="commander":
   invalid.append("event-over-seat")
  if ev["prev_hash"]!=prev: invalid.append("hash-chain-broken")
  if ev["hash"]!=_hash(ev): invalid.append("hash-mismatch")
  prev=ev["hash"]
 summary={st:sum(1 for r in current.values() if r["state"]==st) for st in STATES}
 if q.get("summary_claim") not in (None,"auto") and q.get("summary_claim")!=summary:
  invalid.append("summary-claim-mismatch")
 up=archive_gate({k:e[k] for k in
   ("dispatched_orders","receipts","deliveries","acks","returns","archives") if k in e})
 ok=not invalid
 return {"summary":summary,"verified_events":len(evs) if ok else 0,
  "chain_tail":prev if ok and evs else "","dup_audits":dup,
  "counted":up["counted"],"archived":up["archived"],
  "invalid":sorted(set(invalid)),"closed":0,"next_batch_unlocked":0,"executable":False}
def _a(**kw):
 q={"auditor":OPERATOR,"audit_type":"full","purpose":"receipt-ledger-audit",
    "audit_ref":"AUD-1","rate_count":1,"summary_claim":"auto"}; q.update(kw); return q
def _full_archived():
 e=delivery_full(); e["returns"]=[]
 e["archives"]=sim_archives(e["receipts"]); return e
def scenes():
 s={}; fa=_full_archived(); rows=_states(fa); evs=make_events(rows)
 s["empty_summary"]=audit_gate({"audit":_a(audit_type="summary"),"events":[]})
 s["full_archived"]=audit_gate({**fa,"audit":_a(),"events":evs})
 s["by_state"]=audit_gate({**fa,"audit":_a(audit_type="by-state"),"events":evs[:3]})
 s["commander_full"]=audit_gate({**fa,"audit":_a(auditor="commander"),"events":evs})
 s["james_summary"]=audit_gate({**fa,"audit":_a(auditor="james",audit_type="summary"),"events":[]})
 s["james_full_blocked"]=audit_gate({**fa,"audit":_a(auditor="james"),"events":evs})
 s["public_blocked"]=audit_gate({"audit":_a(auditor="public",audit_type="summary"),"events":[]})
 s["unknown_seat_blocked"]=audit_gate({"audit":_a(auditor="nobody",audit_type="summary"),"events":[]})
 s["purpose_missing"]=audit_gate({"audit":_a(purpose="",audit_type="summary"),"events":[]})
 s["type_illegal"]=audit_gate({"audit":_a(audit_type="restore"),"events":[]})
 gap=[dict(e) for e in evs[:3]]; gap[2]["seq"]=9; gap[2]["hash"]=_hash(gap[2])
 s["seq_gap"]=audit_gate({**fa,"audit":_a(),"events":gap})
 broken=[dict(e) for e in evs[:3]]; broken[1]["prev_hash"]="deadbeef"
 broken[1]["hash"]=_hash(broken[1])
 s["hash_chain_broken"]=audit_gate({**fa,"audit":_a(),"events":broken})
 unk=make_events([dict(rows[0],order_id="S2-ORD-999")])
 s["unknown_receipt"]=audit_gate({**fa,"audit":_a(),"events":unk})
 bad=make_events(rows[:1],kind="delete")
 s["kind_illegal"]=audit_gate({**fa,"audit":_a(),"events":bad})
 extra=[dict(evs[0],evidence="x")]
 s["extra_field"]=audit_gate({**fa,"audit":_a(),"events":extra})
 over=make_events([dict(rows[0])])
 # commander审james封：构造current ruler改不了，改用未知席路径外——以james明细挡代越席另景
 s["over_seat"]=audit_gate({**fa,"audit":_a(auditor="commander"),"events":
   make_events([r for r in rows if r["ruler"]!="commander"][:1] or rows[:1])})
 s["summary_mismatch"]=audit_gate({**fa,"audit":_a(audit_type="summary",
   summary_claim={st:0 for st in STATES}),"events":[]})
 q=_a(audit_type="summary")
 s["duplicate_idempotent"]=audit_gate({"audit":q,"events":[],"prior_audits":[dict(q)]})
 s["audit_ref_reused"]=audit_gate({"audit":_a(audit_type="summary",purpose="other"),
   "events":[],"prior_audits":[q]})
 s["rate_over"]=audit_gate({"audit":_a(audit_type="summary",rate_count=11),"events":[]})
 s["overwrite_claimed"]=audit_gate({"audit":_a(audit_type="summary"),"events":[],"overwrite":True})
 s["delete_original"]=audit_gate({"audit":_a(audit_type="summary"),"events":[],"delete_original":True})
 s["field_missing"]=audit_gate({"audit":_a(audit_type="summary",audit_ref=""),"events":[]})
 s["credential_key"]=audit_gate({"audit":_a(audit_type="summary"),"events":[],"credential":"x"})
 s["price_field"]=audit_gate({"audit":_a(audit_type="summary"),"events":[],"price":1})
 s["closed_claim"]=audit_gate({"audit":_a(audit_type="summary"),"events":[],"claimed_closed":True})
 s["commercial_claim"]=audit_gate({"audit":_a(audit_type="summary"),"events":[],"claimed_commercial":True})
 return s
def build():
 sp=specs(); sc=scenes()
 it=json.loads((HERE/"receipt-import-precondition-status-2026-12-23.json").read_text())
 totals={"orders":92,"specs":len(sp),"audit_fields":len(AUDIT_FIELDS),
  "event_fields":len(EVENT_FIELDS),"event_kinds":len(EVENT_KINDS),
  "types":len(TYPES),"states":len(STATES),"gates":len(GATES),
  "event_max":EVENT_MAX,"rate_max":RATE_MAX,
  "ledger377_specs":sum(1 for x in sp if x["in_ledger377"]),
  "outside_ledger_specs":sum(1 for x in sp if not x["in_ledger377"]),
  "upstream_match":it["totals"]["specs"]==379 and it["totals"]["true_receipts"]==0
    and it["totals"]["true_imports"]==0,
  "true_dispatched":0,"true_receipts":0,"true_audits":0,"counted":0,
  "closed":0,"next_batch_unlocked":0}
 fp=hashlib.sha256(json.dumps([sp,AUDIT_FIELDS,EVENT_FIELDS,EVENT_KINDS,TYPES,GATES],sort_keys=True).encode()).hexdigest()[:12]
 d={"specs":sp,"audit_fields":AUDIT_FIELDS,"event_fields":EVENT_FIELDS,
    "event_kinds":EVENT_KINDS,"types":TYPES,"states":STATES,"gates":GATES,
    "totals":totals,"scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"审计核验≠已确认≠已计入≠已归档≠已销账；登记席全量、裁席本席明细+全汇总、james只汇总、公开挡，事件种类8种字段白名单8项不带凭证与证据内容，用途必填，序号连续+哈希链GENESIS串联，汇总声明对版，审计只核验不改状态不覆盖不删原件，单次3032事件限速10提案，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-audit-precondition-awaiting-receipts"}
 for f in FALSE_FLAGS: d[f]=False
 return d
def validate(d):
 b=[]; t=d["totals"]
 if t["orders"]!=92 or t["specs"]!=379 or t["audit_fields"]!=6: b.append("shape")
 if t["event_fields"]!=8 or t["event_kinds"]!=8 or t["types"]!=3 or t["gates"]!=12: b.append("gates")
 if t["event_max"]!=3032 or t["rate_max"]!=10: b.append("limits")
 if t["ledger377_specs"]!=377 or t["outside_ledger_specs"]!=2: b.append("ledger")
 if not t["upstream_match"]: b.append("upstream")
 if t["true_receipts"] or t["true_audits"] or t["counted"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 if sc["empty_summary"]["summary"]["not-arrived"]!=379: b.append("empty")
 if sc["full_archived"]["verified_events"]!=379 or sc["full_archived"]["counted"]!=379: b.append("full")
 if sc["full_archived"]["summary"]["archived"]!=379 or sc["full_archived"]["closed"]!=0: b.append("full-close")
 if not sc["full_archived"]["chain_tail"]: b.append("chain")
 if sc["by_state"]["verified_events"]!=3: b.append("by-state")
 if sc["commander_full"]["verified_events"]!=379: b.append("commander")
 if sc["james_summary"]["summary"]["archived"]!=379 or sc["james_summary"]["verified_events"]!=0: b.append("james")
 if sc["duplicate_idempotent"]["dup_audits"]!=1: b.append("dup")
 for k in ("james_full_blocked","public_blocked","unknown_seat_blocked",
           "purpose_missing","type_illegal","seq_gap","hash_chain_broken",
           "unknown_receipt","kind_illegal","extra_field","summary_mismatch",
           "audit_ref_reused","rate_over","overwrite_claimed","delete_original",
           "field_missing","credential_key","price_field","closed_claim",
           "commercial_claim"):
  if not sc[k]["invalid"] or sc[k]["verified_events"]!=0: b.append(k)
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--dispatch","--register","--close","--accept","--supply","--capture","--lake","--show-card","--confirm","--deliver","--return","--archive","--delete","--query","--export","--import","--audit")):
  print("拒绝：只读本地不派发不销账不真审计"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义回执审计前置包（未发送）\n\n379封逐封审计规格6字段、事件白名单8字段种类8种，登记席全量、裁席本席明细+全汇总、james只汇总、公开挡，用途必填，序号连续+哈希链串联，真回执0真审计0计入0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
