#!/usr/bin/env python3
"""语义回执全链总对账前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。十层（投递/到场/确认/回送/归档/查询/导出/导入/
审计/留存）各判本层——十层拼全链时逐封是否同一封、每层指纹是否379唯一、
任一层漂移怎样整拒、总对账齐是否等于已销账，此前无一处实算（同名件0、
开关账「语义回执全链总对账」命中0）。本包真调用十层specs()聚合对账，
不复制各层判定、不改上游本体；只读本地不派发不销账不验收不供数不入湖
不首抓不弹卡不售卖不收费不删除，商用升James price=null。
接口卡五栏：
 输入 十层specs各379封+对账条目SIM（对账席/用途/reconcile_ref/限速计数/
      层宣称/逐封覆写）；
 输出 逐层规格数/指纹唯一数/跨层对版checks/matchedReceipts/逐景判定/真状态；
 字段 layers/layer_specs/match_fields/gates/totals/scenes/plan/operator；
 错误态 缺层/多余层/字段漂移/指纹重复/缺封/裁席漂移/公开对账/未知席/
        用途缺/限速超限/reconcile_ref异对复用/多余字段/凭证键/价格字段/宣称；
 验收 verify全绿+真派发0+真回执0+真对账0+计入0+已销账0+真数未动+--reconcile拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import copy,hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
import receipt_delivery_precondition_2026_12_23 as _delivery
import receipt_arrival_precondition_2026_12_23 as _arrival
import receipt_confirmation_precondition_2026_12_23 as _confirmation
import receipt_return_precondition_2026_12_23 as _return
import receipt_archive_precondition_2026_12_23 as _archive
import receipt_query_precondition_2026_12_23 as _query
import receipt_export_precondition_2026_12_23 as _export
import receipt_import_precondition_2026_12_23 as _import
import receipt_audit_precondition_2026_12_23 as _audit
import receipt_retention_execution_precondition_2026_12_23 as _retention
LAYER_MODS=[("delivery",_delivery),("arrival",_arrival),("confirmation",_confirmation),
 ("return",_return),("archive",_archive),("query",_query),("export",_export),
 ("import",_import),("audit",_audit),("retention",_retention)]
OUT=HERE/"receipt-full-chain-total-reconciliation-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-full-chain-total-reconciliation-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"; RATE_MAX=10
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched","deleted"]
LAYERS=[n for n,_ in LAYER_MODS]
MATCH_FIELDS=["order_id","sheet_index","step","kind","evidence_kind","ruler","in_ledger377"]
RECONCILE_FIELDS=["reconciler","purpose","reconcile_ref","rate_count"]
GATES=["ten-layers-each-379-specs","per-layer-fingerprint-379-unique",
 "cross-layer-seven-fields-match-per-receipt","any-layer-drift-whole-reject",
 "registrar-full-commander-own-james-summary-only","public-and-unknown-seat-blocked",
 "purpose-required-no-credential-no-evidence-content",
 "duplicate-reconciliation-idempotent-rate-max10-proposal",
 "outside-ledger2-separately-listed-never-merged-into-377",
 "reconciliation-ne-counted-ne-closed-ne-next-batch",
 "reconciliation-fields-complete","matched-379-required"]
def _fp(x): return hashlib.sha256(json.dumps(x,sort_keys=True,ensure_ascii=False).encode()).hexdigest()[:12]
def layers():
 out=[]
 for name,mod in LAYER_MODS:
  sp=mod.specs(); fps=[_fp(s) for s in sp]
  out.append({"layer":name,"specs":len(sp),"unique_fingerprints":len(set(fps)),
   "ledger377":sum(1 for s in sp if s["in_ledger377"]),
   "outside_ledger":sum(1 for s in sp if not s["in_ledger377"]),
   "fingerprint":_fp(fps)})
 return out
def layer_specs(name):
 return dict(LAYER_MODS)[name].specs()
def _q(**kw):
 q={"reconciler":OPERATOR,"purpose":"receipt-full-chain-total-reconciliation",
    "reconcile_ref":"REC-1","rate_count":1}; q.update(kw); return q
def reconcile_gate(entry=None):
 e=entry or {}; q=dict(e.get("reconcile") or {})
 invalid=[]
 for k in ("credential","token","price","claimed_closed","claimed_commercial","claimed_deleted"):
  if k in e: invalid.append(k.replace("_","-"))
 if any(q.get(f) is None or q.get(f)=="" for f in RECONCILE_FIELDS):
  invalid.append("reconcile-field-missing")
 if q.get("reconciler") not in (OPERATOR,"commander","james"):
  invalid.append("reconciler-not-allowed")
 if not isinstance(q.get("rate_count"),int) or q.get("rate_count",0)>RATE_MAX:
  invalid.append("rate-over-max")
 seen={p.get("reconcile_ref"):p for p in e.get("prior_reconciliations") or []}; dup=0
 if q.get("reconcile_ref") in seen:
  if seen[q["reconcile_ref"]]==q: dup=1
  else: invalid.append("reconcile-ref-reused-different-reconciliation")
 # layer specs: SIM override per layer, else real upstream specs()
 sim=e.get("layer_specs") or {}
 per={}
 for name in LAYERS:
  if name in (e.get("omit_layers") or []): invalid.append("layer-missing:"+name); continue
  sp=copy.deepcopy(sim[name]) if name in sim else layer_specs(name)
  per[name]=sp
 for name in sim:
  if name not in LAYERS: invalid.append("unknown-layer:"+name)
 checks=0; matched=0
 if len(per)==len(LAYERS):
  for name,sp in per.items():
   if len(sp)!=379: invalid.append("layer-specs-not-379:"+name)
   if len({_fp(s) for s in sp})!=len(sp): invalid.append("fingerprint-duplicate:"+name)
  base={}
  for name in LAYERS:
   for s in per[name]:
    key=(s.get("order_id"),s.get("sheet_index"))
    if key in base:
     for f in MATCH_FIELDS:
      checks+=1
      if s.get(f)!=base[key].get(f): invalid.append(f"field-drift:{name}:{f}")
    else:
     base[key]=s
  keys_per=[{(s.get("order_id"),s.get("sheet_index")) for s in per[n]} for n in LAYERS]
  common=set.intersection(*keys_per) if keys_per else set()
  drifted={tuple(x.split(":",2)[1:]) for x in invalid if x.startswith("field-drift")}
  matched=len(common)
  if any(x.startswith("field-drift") for x in invalid): matched=max(0,matched-1)
  if len(common)!=379: invalid.append("receipt-set-mismatch")
 ok=not invalid
 return {"layers_present":len(per),"checks":checks,
  "matched_receipts":matched if ok else (matched if len(per)==len(LAYERS) else 0),
  "reconciled":bool(ok and matched==379),"dup_reconciliations":dup,
  "counted":0,"closed":0,"next_batch_unlocked":0,
  "invalid":sorted(set(invalid)),"executable":False}
def scenes():
 s={}
 s["all_ten_matched"]=reconcile_gate({"reconcile":_q()})
 s["commander_own"]=reconcile_gate({"reconcile":_q(reconciler="commander")})
 s["james_summary"]=reconcile_gate({"reconcile":_q(reconciler="james")})
 q=_q(); s["duplicate_idempotent"]=reconcile_gate({"reconcile":q,"prior_reconciliations":[dict(q)]})
 s["ref_reused"]=reconcile_gate({"reconcile":_q(purpose="other"),"prior_reconciliations":[q]})
 s["missing_layer"]=reconcile_gate({"reconcile":_q(),"omit_layers":["audit"]})
 # drift: one field in one layer
 sp=copy.deepcopy(layer_specs("archive")); sp[0]["kind"]="drifted-kind"
 s["kind_drift"]=reconcile_gate({"reconcile":_q(),"layer_specs":{"archive":sp}})
 sp=copy.deepcopy(layer_specs("query")); sp[5]["ruler"]="james"
 s["ruler_drift"]=reconcile_gate({"reconcile":_q(),"layer_specs":{"query":sp}})
 sp=copy.deepcopy(layer_specs("export")); sp[0]["in_ledger377"]=not sp[0]["in_ledger377"]
 s["ledger_flag_drift"]=reconcile_gate({"reconcile":_q(),"layer_specs":{"export":sp}})
 sp=copy.deepcopy(layer_specs("import")); sp[1]=copy.deepcopy(sp[0])
 s["fingerprint_duplicate"]=reconcile_gate({"reconcile":_q(),"layer_specs":{"import":sp}})
 sp=copy.deepcopy(layer_specs("retention"))[:378]
 s["missing_receipt"]=reconcile_gate({"reconcile":_q(),"layer_specs":{"retention":sp}})
 s["unknown_layer"]=reconcile_gate({"reconcile":_q(),"layer_specs":{"bogus":layer_specs("audit")}})
 s["public_blocked"]=reconcile_gate({"reconcile":_q(reconciler="public")})
 s["unknown_seat_blocked"]=reconcile_gate({"reconcile":_q(reconciler="nobody")})
 s["purpose_missing"]=reconcile_gate({"reconcile":_q(purpose="")})
 s["rate_over"]=reconcile_gate({"reconcile":_q(rate_count=11)})
 s["field_missing"]=reconcile_gate({"reconcile":_q(reconcile_ref="")})
 s["credential_key"]=reconcile_gate({"reconcile":_q(),"credential":"x"})
 s["price_field"]=reconcile_gate({"reconcile":_q(),"price":1})
 s["closed_claim"]=reconcile_gate({"reconcile":_q(),"claimed_closed":True})
 s["commercial_claim"]=reconcile_gate({"reconcile":_q(),"claimed_commercial":True})
 s["deleted_claim"]=reconcile_gate({"reconcile":_q(),"claimed_deleted":True})
 return s
def build():
 ls=layers(); sc=scenes()
 rt=json.loads((HERE/"receipt-retention-execution-precondition-status-2026-12-23.json").read_text())
 totals={"orders":92,"layers":len(ls),"specs_per_layer":379,
  "total_specs":sum(x["specs"] for x in ls),
  "unique_fingerprints_per_layer":[x["unique_fingerprints"] for x in ls],
  "match_fields":len(MATCH_FIELDS),"reconcile_fields":len(RECONCILE_FIELDS),
  "gates":len(GATES),"checks":sc["all_ten_matched"]["checks"],
  "matched_receipts":sc["all_ten_matched"]["matched_receipts"],
  "ledger377_specs":ls[0]["ledger377"],"outside_ledger_specs":ls[0]["outside_ledger"],
  "upstream_match":rt["totals"]["specs"]==379 and rt["totals"]["true_receipts"]==0
    and rt["totals"]["true_deleted"]==0,
  "true_dispatched":0,"true_receipts":0,"true_reconciliations":0,
  "counted":0,"closed":0,"next_batch_unlocked":0}
 fp=_fp([ls,MATCH_FIELDS,GATES])
 d={"layers":ls,"match_fields":MATCH_FIELDS,"reconcile_fields":RECONCILE_FIELDS,
    "gates":GATES,"totals":totals,
    "scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"总对账齐≠已计入≠已销账≠下批解锁；十层逐层379封、跨层七字段逐封对版、任一层漂移整拒，台账外2封单列不并入377，登记席全量、指挥官本席、james只汇总、公开挡，限速10提案，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-full-chain-total-reconciliation-precondition-awaiting-receipts"}
 for f in FALSE_FLAGS: d[f]=False
 return d
def validate(d):
 b=[]; t=d["totals"]
 if t["orders"]!=92 or t["layers"]!=10 or t["specs_per_layer"]!=379 or t["total_specs"]!=3790: b.append("shape")
 if t["unique_fingerprints_per_layer"]!=[379]*10: b.append("fingerprints")
 if t["match_fields"]!=7 or t["reconcile_fields"]!=4 or t["gates"]!=12: b.append("gates")
 if t["checks"]!=379*7*9 or t["matched_receipts"]!=379: b.append("checks")
 if t["ledger377_specs"]!=377 or t["outside_ledger_specs"]!=2: b.append("ledger")
 if not t["upstream_match"]: b.append("upstream")
 if t["true_receipts"] or t["true_reconciliations"] or t["counted"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 a=sc["all_ten_matched"]
 if not a["reconciled"] or a["matched_receipts"]!=379 or a["counted"]!=0 or a["closed"]!=0: b.append("matched")
 if sc["duplicate_idempotent"]["dup_reconciliations"]!=1: b.append("dup")
 for k in ("ref_reused","missing_layer","kind_drift","ruler_drift","ledger_flag_drift",
           "fingerprint_duplicate","missing_receipt","unknown_layer","public_blocked",
           "unknown_seat_blocked","purpose_missing","rate_over","field_missing",
           "credential_key","price_field","closed_claim","commercial_claim","deleted_claim"):
  if not sc[k]["invalid"] or sc[k]["reconciled"]: b.append(k)
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--dispatch","--register","--close","--accept","--supply","--capture","--lake","--show-card","--confirm","--deliver","--return","--archive","--delete","--query","--export","--import","--audit","--assess","--reconcile")):
  print("拒绝：只读本地不派发不真对账不销账"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义回执全链总对账前置包（未发送）\n\n十层逐层379封共3790份规格、每层指纹379唯一、跨层七字段逐封对版checks23877、matched379/379，任一层漂移整拒，台账外2封单列，真派发0真回执0真对账0计入0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
