#!/usr/bin/env python3
"""语义回执留存执行前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。归档只定保留期2555天提案与双批删除声明、审计只核
流转留痕——留存执行面无一处实算：逐封未到期/预警/到期宽限/删除候选、谁能
评估、冻结压过到期、延期怎样批、双批齐是否就能删（本包永不删）、未归档封
能否进留存执行、字段白名单、重复幂等、夜里/离线挂队（同名件0、开关账
「语义回执留存」命中0）。本包真调用审计specs()派生规格、查询_states()派生
逐封当前状态、archive_gate()得计入/归档总数，不复制流转判定、不改上游本体；
只读本地不派发不销账不验收不供数不入湖不首抓不弹卡不售卖不收费不删除，
商用升James price=null。
接口卡五栏：
 输入 379封留存规格+回执流转条目SIM+留存评估条目SIM（评估席/类型/用途/
      retention_ref/限速计数/年龄天数/冻结/延期/双批/夜里离线）；
 输出 逐封留存规格/状态汇总/留存评估(活跃预警宽限候选未归档挂队)/逐景判定/真状态；
 字段 specs/retention_fields/row_fields/freeze_kinds/types/gates/totals/scenes/plan/operator；
 错误态 公开评估/未知席/james明细评估/用途缺/未知封/年龄非法/冻结因非法/
        延期未批/越席行/删现在宣称/限速超限/retention_ref异评复用/多余字段/
        凭证键/价格字段/宣称；
 验收 verify全绿+真回执0+真评估0+真删除0+计入0+已销账0+真数未动+--delete拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
from receipt_delivery_precondition_2026_12_23 import full as delivery_full
from receipt_archive_precondition_2026_12_23 import sim_archives,archive_gate
from receipt_query_precondition_2026_12_23 import _states,STATES
from receipt_audit_precondition_2026_12_23 import specs as audit_specs
OUT=HERE/"receipt-retention-execution-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-retention-execution-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"; RETENTION_DAYS=2555; WARN_DAYS=90; GRACE_DAYS=30; RATE_MAX=10; ROW_MAX=379
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched","deleted"]
RETENTION_FIELDS=["assessor","retention_type","purpose","retention_ref","rate_count","age_days"]
ROW_FIELDS=["order_id","sheet_index","kind","ruler","in_ledger377","state","retention_state"]
FREEZE_KINDS=["legal-hold","audit-hold","dispute-hold","commander-hold"]
TYPES=["full","partial","summary"]
GATES=["retention-six-fields-complete","registrar-full-commander-own-james-summary-only",
 "public-and-unknown-seat-blocked","only-archived-assessed-unarchived-never-candidate",
 "retention2555-warn90-grace30-proposal","past-grace-dual-approval-candidate-never-delete-here",
 "freeze-whitelist-four-overrides-expiry","extension-commander-approved-only",
 "purpose-required-row-whitelist-no-credential-no-evidence-content",
 "night-offline-queue-no-chain-retry","duplicate-assessment-idempotent-rate-max10-proposal",
 "retention-ne-deleted-ne-closed"]
def specs():
 return [{**s,"retention_fields":len(RETENTION_FIELDS),"row_fields":ROW_FIELDS,
          "freeze_kinds":FREEZE_KINDS,"retention_types":TYPES,
          "warn_days":WARN_DAYS,"grace_days":GRACE_DAYS} for s in audit_specs()]
def retention_gate(entry=None):
 e=entry or {}; q=dict(e.get("retention") or {})
 invalid=[]
 for k in ("credential","token","price","claimed_closed","claimed_commercial","claimed_deleted"):
  if k in e: invalid.append(k.replace("_","-"))
 if any(q.get(f) is None or q.get(f)=="" for f in RETENTION_FIELDS):
  invalid.append("retention-field-missing")
 assessor=q.get("assessor"); rtype=q.get("retention_type"); age=q.get("age_days")
 if assessor not in (OPERATOR,"commander","james"): invalid.append("assessor-not-allowed")
 if rtype not in TYPES: invalid.append("type-illegal")
 if not isinstance(q.get("rate_count"),int) or q.get("rate_count",0)>RATE_MAX:
  invalid.append("rate-over-max")
 if not isinstance(age,int) or age<0: invalid.append("age-illegal")
 if rtype in ("full","partial") and assessor=="james":
  invalid.append("james-detail-blocked-summary-only")
 if e.get("delete_now"): invalid.append("delete-now-claimed")
 frozen=dict(e.get("frozen") or {})
 for key,kind in frozen.items():
  if kind not in FREEZE_KINDS: invalid.append("freeze-kind-illegal")
 ext=dict(e.get("extension") or {})
 if ext and ext.get("approved_by")!="commander": invalid.append("extension-not-commander-approved")
 seen={p.get("retention_ref"):p for p in e.get("prior_assessments") or []}; dup=0
 if q.get("retention_ref") in seen:
  if seen[q["retention_ref"]]==q: dup=1
  else: invalid.append("retention-ref-reused-different-assessment")
 current={(r["order_id"],r["sheet_index"]):r for r in _states(e)}
 for key in list(frozen)+list(ext.get("keys") or []):
  if key not in current: invalid.append("unknown-receipt")
 rows=list(current.values())
 if rtype=="partial":
  keys=[tuple(k) for k in e.get("keys") or []]
  if any(k not in current for k in keys): invalid.append("unknown-receipt")
  rows=[current[k] for k in keys if k in current]
 if assessor=="commander" and rtype in ("full","partial"):
  if any(r["ruler"]!="commander" for r in rows): invalid.append("over-seat-row")
  rows=[r for r in rows if r["ruler"]=="commander"]
 queued=0
 if e.get("night") or e.get("offline"):
  queued=len(rows); rows=[]
 dual=bool(e.get("commander_approved") and e.get("james_approved"))
 ext_keys={tuple(k) for k in ext.get("keys") or []} if ext.get("approved_by")=="commander" else set()
 counts={"active":0,"warning":0,"grace":0,"candidate":0,"unarchived":0,"frozen":0}
 out=[]
 for r in rows:
  key=(r["order_id"],r["sheet_index"])
  if r["state"]!="archived": st="unarchived"
  elif key in frozen: st="frozen"
  elif key in ext_keys: st="active"
  elif age<=RETENTION_DAYS-WARN_DAYS: st="active"
  elif age<=RETENTION_DAYS: st="warning"
  elif age<=RETENTION_DAYS+GRACE_DAYS: st="grace"
  elif dual: st="candidate"
  else: st="grace"
  counts[st]+=1; out.append({**{f:r[f] for f in ROW_FIELDS[:-1]},"retention_state":st})
 summary={st:sum(1 for r in current.values() if r["state"]==st) for st in STATES}
 up=archive_gate({k:e[k] for k in
   ("dispatched_orders","receipts","deliveries","acks","returns","archives") if k in e})
 ok=not invalid
 if not ok: counts={k:0 for k in counts}; out=[]
 return {"summary":summary,**counts,"assessed":len(out),"queued":queued if ok else 0,
  "dup_assessments":dup,"counted":up["counted"],"archived":up["archived"],
  "deleted":0,"invalid":sorted(set(invalid)),"closed":0,"next_batch_unlocked":0,"executable":False}
def _r(**kw):
 q={"assessor":OPERATOR,"retention_type":"full","purpose":"receipt-retention-review",
    "retention_ref":"RET-1","rate_count":1,"age_days":100}; q.update(kw); return q
def _full_archived():
 e=delivery_full(); e["returns"]=[]
 e["archives"]=sim_archives(e["receipts"]); return e
def _keys(rows,n=3): return [(r["order_id"],r["sheet_index"]) for r in rows[:n]]
def scenes():
 s={}; fa=_full_archived(); rows=_states(fa); k3=_keys(rows)
 s["unarchived"]=retention_gate({"retention":_r()})
 s["active"]=retention_gate({**fa,"retention":_r()})
 s["warning"]=retention_gate({**fa,"retention":_r(age_days=RETENTION_DAYS-10)})
 s["grace"]=retention_gate({**fa,"retention":_r(age_days=RETENTION_DAYS+10)})
 s["past_grace_no_dual"]=retention_gate({**fa,"retention":_r(age_days=RETENTION_DAYS+GRACE_DAYS+1)})
 s["past_grace_dual_candidate"]=retention_gate({**fa,"retention":_r(age_days=RETENTION_DAYS+GRACE_DAYS+1),
   "commander_approved":True,"james_approved":True})
 s["commander_own"]=retention_gate({**fa,"retention":_r(assessor="commander")})
 s["james_summary"]=retention_gate({**fa,"retention":_r(assessor="james",retention_type="summary")})
 s["james_full_blocked"]=retention_gate({**fa,"retention":_r(assessor="james")})
 s["frozen_overrides"]=retention_gate({**fa,"retention":_r(age_days=RETENTION_DAYS+GRACE_DAYS+1),
   "commander_approved":True,"james_approved":True,
   "frozen":{k:"legal-hold" for k in k3}})
 s["extension_active"]=retention_gate({**fa,"retention":_r(age_days=RETENTION_DAYS+GRACE_DAYS+1),
   "commander_approved":True,"james_approved":True,
   "extension":{"approved_by":"commander","keys":k3}})
 s["extension_unapproved"]=retention_gate({**fa,"retention":_r(),
   "extension":{"approved_by":"james","keys":k3}})
 s["partial3"]=retention_gate({**fa,"retention":_r(retention_type="partial"),"keys":k3})
 q=_r(retention_type="summary")
 s["duplicate_idempotent"]=retention_gate({"retention":q,"prior_assessments":[dict(q)]})
 s["ref_reused"]=retention_gate({"retention":_r(retention_type="summary",purpose="other"),
   "prior_assessments":[q]})
 s["night_queue"]=retention_gate({**fa,"retention":_r(),"night":True})
 s["offline_queue"]=retention_gate({**fa,"retention":_r(),"offline":True})
 s["public_blocked"]=retention_gate({"retention":_r(assessor="public",retention_type="summary")})
 s["unknown_seat_blocked"]=retention_gate({"retention":_r(assessor="nobody",retention_type="summary")})
 s["purpose_missing"]=retention_gate({"retention":_r(purpose="",retention_type="summary")})
 s["type_illegal"]=retention_gate({"retention":_r(retention_type="delete")})
 s["age_illegal"]=retention_gate({"retention":_r(age_days=-1)})
 s["freeze_kind_illegal"]=retention_gate({**fa,"retention":_r(),"frozen":{k3[0]:"whatever"}})
 s["unknown_receipt"]=retention_gate({**fa,"retention":_r(retention_type="partial"),
   "keys":[("S2-ORD-999",1)]})
 s["delete_now"]=retention_gate({**fa,"retention":_r(),"delete_now":True})
 s["rate_over"]=retention_gate({"retention":_r(retention_type="summary",rate_count=11)})
 s["field_missing"]=retention_gate({"retention":_r(retention_type="summary",retention_ref="")})
 s["credential_key"]=retention_gate({"retention":_r(retention_type="summary"),"credential":"x"})
 s["price_field"]=retention_gate({"retention":_r(retention_type="summary"),"price":1})
 s["closed_claim"]=retention_gate({"retention":_r(retention_type="summary"),"claimed_closed":True})
 s["commercial_claim"]=retention_gate({"retention":_r(retention_type="summary"),"claimed_commercial":True})
 s["deleted_claim"]=retention_gate({"retention":_r(retention_type="summary"),"claimed_deleted":True})
 return s
def build():
 sp=specs(); sc=scenes()
 at=json.loads((HERE/"receipt-audit-precondition-status-2026-12-23.json").read_text())
 totals={"orders":92,"specs":len(sp),"retention_fields":len(RETENTION_FIELDS),
  "row_fields":len(ROW_FIELDS),"freeze_kinds":len(FREEZE_KINDS),
  "types":len(TYPES),"states":len(STATES),"gates":len(GATES),
  "retention_days":RETENTION_DAYS,"warn_days":WARN_DAYS,"grace_days":GRACE_DAYS,
  "rate_max":RATE_MAX,"row_max":ROW_MAX,
  "ledger377_specs":sum(1 for x in sp if x["in_ledger377"]),
  "outside_ledger_specs":sum(1 for x in sp if not x["in_ledger377"]),
  "upstream_match":at["totals"]["specs"]==379 and at["totals"]["true_receipts"]==0
    and at["totals"]["true_audits"]==0,
  "true_dispatched":0,"true_receipts":0,"true_assessments":0,"true_deleted":0,
  "counted":0,"closed":0,"next_batch_unlocked":0}
 fp=hashlib.sha256(json.dumps([sp,RETENTION_FIELDS,ROW_FIELDS,FREEZE_KINDS,TYPES,GATES],sort_keys=True).encode()).hexdigest()[:12]
 d={"specs":sp,"retention_fields":RETENTION_FIELDS,"row_fields":ROW_FIELDS,
    "freeze_kinds":FREEZE_KINDS,"types":TYPES,"states":STATES,"gates":GATES,
    "totals":totals,"scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"留存评估≠已到期删除≠已删除≠已销账；只评已归档封，保留2555天预警90天宽限30天提案，过宽限指挥官+James双批齐才列删除候选且本包永不删，冻结压过到期，延期指挥官批，登记席全量、指挥官本席、james只汇总、公开挡，夜里离线挂队，限速10提案，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-retention-execution-precondition-awaiting-receipts"}
 for f in FALSE_FLAGS: d[f]=False
 return d
def validate(d):
 b=[]; t=d["totals"]
 if t["orders"]!=92 or t["specs"]!=379 or t["retention_fields"]!=6: b.append("shape")
 if t["row_fields"]!=7 or t["freeze_kinds"]!=4 or t["types"]!=3 or t["gates"]!=12: b.append("gates")
 if t["retention_days"]!=2555 or t["warn_days"]!=90 or t["grace_days"]!=30: b.append("windows")
 if t["ledger377_specs"]!=377 or t["outside_ledger_specs"]!=2: b.append("ledger")
 if not t["upstream_match"]: b.append("upstream")
 if t["true_receipts"] or t["true_assessments"] or t["true_deleted"] or t["counted"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 if sc["unarchived"]["unarchived"]!=379 or sc["unarchived"]["candidate"]!=0: b.append("unarchived")
 if sc["active"]["active"]!=379: b.append("active")
 if sc["warning"]["warning"]!=379: b.append("warning")
 if sc["grace"]["grace"]!=379: b.append("grace")
 if sc["past_grace_no_dual"]["candidate"]!=0: b.append("no-dual")
 c=sc["past_grace_dual_candidate"]
 if c["candidate"]!=379 or c["deleted"]!=0 or c["closed"]!=0 or c["counted"]!=379: b.append("candidate")
 if sc["commander_own"]["assessed"]!=379: b.append("commander")
 if sc["james_summary"]["summary"]["archived"]!=379: b.append("james")
 if sc["frozen_overrides"]["frozen"]!=3 or sc["frozen_overrides"]["candidate"]!=376: b.append("frozen")
 if sc["extension_active"]["active"]!=3 or sc["extension_active"]["candidate"]!=376: b.append("extension")
 if sc["partial3"]["assessed"]!=3: b.append("partial")
 if sc["duplicate_idempotent"]["dup_assessments"]!=1: b.append("dup")
 if sc["night_queue"]["queued"]!=379 or sc["offline_queue"]["queued"]!=379: b.append("queue")
 for k in ("james_full_blocked","extension_unapproved","ref_reused","public_blocked",
           "unknown_seat_blocked","purpose_missing","type_illegal","age_illegal",
           "freeze_kind_illegal","unknown_receipt","delete_now","rate_over",
           "field_missing","credential_key","price_field","closed_claim",
           "commercial_claim","deleted_claim"):
  if not sc[k]["invalid"] or sc[k]["assessed"]!=0: b.append(k)
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--dispatch","--register","--close","--accept","--supply","--capture","--lake","--show-card","--confirm","--deliver","--return","--archive","--delete","--query","--export","--import","--audit","--assess")):
  print("拒绝：只读本地不派发不真删除不真评估"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义回执留存执行前置包（未发送）\n\n379封逐封留存规格6字段、行白名单7字段，只评已归档封，保留2555天预警90天宽限30天提案，过宽限双批齐才列删除候选且本包永不删，冻结压过到期，真回执0真评估0真删除0计入0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
