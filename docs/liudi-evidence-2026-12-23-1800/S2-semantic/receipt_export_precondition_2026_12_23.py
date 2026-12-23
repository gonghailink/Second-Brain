#!/usr/bin/env python3
"""语义回执导出前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。投递/到场/确认/回送/归档/查询只判流转、终局留存
与逐查——导出面无一处实算：谁能整批导出（登记席全量vs裁席本席明细+汇总
vs james只汇总vs公开）、类型/格式白名单、行字段白名单防凭证与证据内容
外泄、目的地外发怎样挡、清单校验和钉版防篡改、重复幂等、限额、导出改
不改状态/删不删原件（同名件0、开关账「语义回执导出」命中0）。
本包真调用查询_states()派生逐封状态、archive_gate()得计入/归档总数，
不复制流转判定、不改上游本体；只读本地不派发不销账不验收不供数不入湖
不首抓不弹卡不售卖不收费不删除，商用升James price=null。
接口卡五栏：
 输入 379封导出规格+回执/投递/确认/回送/归档条目SIM+导出条目SIM（导出席/
      类型/格式/状态过滤/单过滤/目的地/用途/export_ref/限速计数/清单校验和）；
 输出 逐封导出规格/状态汇总/导出清单(行数+校验和+渲染字节)/逐景判定/真状态；
 字段 specs/export_fields/row_fields/types/formats/states/gates/totals/scenes/plan/operator；
 错误态 公开导出/未知席/james明细导出/外部目的地/格式非法/用途缺/校验和不符/
        未知状态/未知单/类型非法/限速超限/export_ref异导复用/改状态删原件宣称/
        凭证键/价格字段/宣称；
 验收 verify全绿+真回执0+真导出0+计入0+已销账0+真数未动+--export拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
from receipt_delivery_precondition_2026_12_23 import full as delivery_full,one as delivery_one
from receipt_return_precondition_2026_12_23 import one as return_one
from receipt_archive_precondition_2026_12_23 import (
    specs as archive_specs,sim_archives,archive_gate)
from receipt_query_precondition_2026_12_23 import _states,RESULT_FIELDS,STATES
OUT=HERE/"receipt-export-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-export-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"; ROW_MAX=379; RATE_MAX=10
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched","deleted"]
EXPORT_FIELDS=["exporter","export_type","format","state_filter","order_filter",
 "destination","purpose","export_ref","rate_count"]
ROW_FIELDS=RESULT_FIELDS
TYPES=["full","by-order","by-state","summary"]
FORMATS=["json","csv","md"]
GATES=["export-nine-fields-complete","registrar-full-commander-own-detail-james-summary-only",
 "public-and-unknown-seat-blocked","type-format-whitelist-json-csv-md",
 "row-field-whitelist-no-credential-no-evidence-content",
 "destination-local-evidence-only-external-blocked","purpose-required",
 "manifest-rows-checksum-pinned","export-read-only-no-mutation-no-delete-original",
 "duplicate-export-idempotent-row-max379-rate-max10-proposal",
 "export-ne-counted-ne-closed"]
def specs():
 return [{**s,"export_fields":len(EXPORT_FIELDS),"row_fields":ROW_FIELDS,
          "types":TYPES,"formats":FORMATS,"row_max":ROW_MAX,"rate_max":RATE_MAX}
         for s in archive_specs()]
def _render(rows,fmt):
 if fmt=="json": return json.dumps(rows,ensure_ascii=False,sort_keys=True)
 if fmt=="csv":
  return "\n".join([",".join(ROW_FIELDS)]+
   [",".join(str(r[k]) for k in ROW_FIELDS) for r in rows])
 return "\n".join(["|"+"|".join(ROW_FIELDS)+"|"]+
   ["|"+"|".join(str(r[k]) for k in ROW_FIELDS)+"|" for r in rows])
def export_gate(entry=None):
 """导出闸SIM：登记席全量、裁席commander本席明细+全汇总、james只汇总
    计数明细挡、公开/未知席挡；目的地只落local-evidence外部挡，用途必填，
    清单带行数+校验和钉版，导出只读不改状态不删原件，closed恒0。"""
 e=entry or {}; q=dict(e.get("export") or {})
 invalid=[]
 for k in ("credential","token","price","claimed_closed","claimed_commercial"):
  if k in e: invalid.append(k.replace("_","-"))
 if any(q.get(f) is None or q.get(f)=="" for f in EXPORT_FIELDS):
  invalid.append("export-field-missing")
 exporter=q.get("exporter"); etype=q.get("export_type"); fmt=q.get("format")
 if exporter not in (OPERATOR,"commander","james"):
  invalid.append("exporter-not-allowed")
 if etype not in TYPES: invalid.append("type-illegal")
 if fmt not in FORMATS: invalid.append("format-illegal")
 if q.get("state_filter") not in STATES+["all"]: invalid.append("state-unknown")
 orders={s["order_id"] for s in archive_specs()}
 if q.get("order_filter") not in orders|{"all"}: invalid.append("order-unknown")
 if etype=="by-order" and q.get("order_filter")=="all":
  invalid.append("by-order-needs-order-filter")
 if etype=="by-state" and q.get("state_filter")=="all":
  invalid.append("by-state-needs-state-filter")
 if q.get("destination")!="local-evidence":
  invalid.append("destination-external-blocked")
 if not isinstance(q.get("rate_count"),int) or q.get("rate_count",0)>RATE_MAX:
  invalid.append("rate-over-max")
 if e.get("mutate"): invalid.append("export-mutation-claimed")
 if e.get("delete_original"): invalid.append("delete-original-claimed")
 if etype in ("full","by-order","by-state") and exporter=="james":
  invalid.append("james-detail-blocked-summary-only")
 seen={p.get("export_ref"):p for p in e.get("prior_exports") or []}
 dup=0
 if q.get("export_ref") in seen:
  if seen[q["export_ref"]]==q: dup=1
  else: invalid.append("export-ref-reused-different-export")
 rows_all=_states(e) if not invalid else []
 summary={st:sum(1 for r in rows_all if r["state"]==st) for st in STATES}
 rows=[r for r in rows_all
   if q.get("state_filter") in ("all",r["state"])
   and q.get("order_filter") in ("all",r["order_id"])]
 if exporter=="commander":
  rows=[r for r in rows if r["ruler"]=="commander"]
 if etype=="summary": rows=[]
 if len(rows)>ROW_MAX: invalid.append("row-over-max")
 rendered=_render(rows,fmt) if fmt in FORMATS and not invalid else ""
 checksum=hashlib.sha256(rendered.encode()).hexdigest()[:16] if rendered else ""
 if e.get("claimed_checksum") and e["claimed_checksum"]!=checksum:
  invalid.append("manifest-checksum-mismatch"); rows=[]; rendered=""; checksum=""
 up=archive_gate({k:e[k] for k in
   ("dispatched_orders","receipts","deliveries","acks","returns","archives") if k in e})
 return {"summary":summary,"manifest_rows":len(rows),"checksum":checksum,
  "rendered_bytes":len(rendered.encode()),"preview":rows[:3],
  "dup_exports":dup,"counted":up["counted"],"archived":up["archived"],
  "invalid":sorted(set(invalid)),"closed":0,"next_batch_unlocked":0,
  "executable":False}
def _x(**kw):
 q={"exporter":OPERATOR,"export_type":"summary","format":"json",
    "state_filter":"all","order_filter":"all","destination":"local-evidence",
    "purpose":"receipt-ledger-audit","export_ref":"EXP-1","rate_count":1}
 q.update(kw); return q
def _full_archived():
 e=delivery_full(); e["returns"]=[]
 e["archives"]=sim_archives(e["receipts"]); return e
def scenes():
 s={}
 s["empty_summary"]=export_gate({"export":_x()})
 s["full_archived_json"]=export_gate({**_full_archived(),
   "export":_x(export_type="full")})
 s["full_counted_csv"]=export_gate({**delivery_full(),"returns":[],
   "export":_x(export_type="full",format="csv")})
 s["full_counted_md"]=export_gate({**delivery_full(),"returns":[],
   "export":_x(export_type="full",format="md")})
 s["commander_full"]=export_gate({**delivery_full(),"returns":[],
   "export":_x(exporter="commander",export_type="full")})
 s["james_summary"]=export_gate({**delivery_full(),"returns":[],
   "export":_x(exporter="james")})
 s["james_full_blocked"]=export_gate({**delivery_full(),"returns":[],
   "export":_x(exporter="james",export_type="full")})
 s["public_blocked"]=export_gate({"export":_x(exporter="public",export_type="full")})
 s["unknown_seat_blocked"]=export_gate({"export":_x(exporter="nobody")})
 e=return_one(rkw={"decision":"reject"})
 s["by_state_returned"]=export_gate({**e,"archives":[],
   "export":_x(export_type="by-state",state_filter="returned")})
 s["by_order"]=export_gate({**delivery_full(),"returns":[],
   "export":_x(export_type="by-order",order_filter="S2-ORD-001")})
 s["by_state_all_blocked"]=export_gate({"export":_x(export_type="by-state")})
 s["unknown_state"]=export_gate({"export":_x(state_filter="bogus")})
 s["unknown_order"]=export_gate({"export":_x(order_filter="S2-ORD-999")})
 s["external_destination"]=export_gate({"export":_x(destination="external-drive")})
 s["format_zip"]=export_gate({"export":_x(format="zip")})
 s["purpose_missing"]=export_gate({"export":_x(purpose="")})
 s["type_illegal"]=export_gate({"export":_x(export_type="dump")})
 base={**delivery_full(),"returns":[],"export":_x(export_type="full")}
 good=export_gate(base)["checksum"]
 s["checksum_match"]=export_gate({**base,"claimed_checksum":good})
 s["checksum_mismatch"]=export_gate({**base,"claimed_checksum":"deadbeefdeadbeef"})
 q=_x()
 s["duplicate_idempotent"]=export_gate({"export":q,"prior_exports":[dict(q)]})
 s["export_ref_reused"]=export_gate({"export":_x(export_type="full"),
   "prior_exports":[_x()]})
 s["rate_over"]=export_gate({"export":_x(rate_count=11)})
 s["mutate_claimed"]=export_gate({"export":_x(),"mutate":True})
 s["delete_original"]=export_gate({"export":_x(),"delete_original":True})
 s["field_missing"]=export_gate({"export":_x(export_ref="")})
 s["credential_key"]=export_gate({"export":_x(),"credential":"x"})
 s["price_field"]=export_gate({"export":_x(),"price":1})
 s["closed_claim"]=export_gate({"export":_x(),"claimed_closed":True})
 s["commercial_claim"]=export_gate({"export":_x(),"claimed_commercial":True})
 return s
def build():
 sp=specs(); sc=scenes()
 qt=json.loads((HERE/"receipt-query-precondition-status-2026-12-23.json").read_text())
 totals={"orders":92,"specs":len(sp),"export_fields":len(EXPORT_FIELDS),
  "row_fields":len(ROW_FIELDS),"types":len(TYPES),"formats":len(FORMATS),
  "states":len(STATES),"gates":len(GATES),"row_max":ROW_MAX,"rate_max":RATE_MAX,
  "ledger377_specs":sum(1 for x in sp if x["in_ledger377"]),
  "outside_ledger_specs":sum(1 for x in sp if not x["in_ledger377"]),
  "upstream_match":qt["totals"]["specs"]==379 and qt["totals"]["true_receipts"]==0
    and qt["totals"]["counted"]==0,
  "true_dispatched":0,"true_receipts":0,"true_exports":0,"counted":0,
  "closed":0,"next_batch_unlocked":0}
 fp=hashlib.sha256(json.dumps([sp,EXPORT_FIELDS,ROW_FIELDS,TYPES,FORMATS,GATES],sort_keys=True).encode()).hexdigest()[:12]
 d={"specs":sp,"export_fields":EXPORT_FIELDS,"row_fields":ROW_FIELDS,
    "types":TYPES,"formats":FORMATS,"states":STATES,"gates":GATES,"totals":totals,
    "scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"导出≠已确认≠已计入≠已归档≠已销账；登记席全量、裁席本席明细+全汇总、james只汇总、公开挡，类型full/by-order/by-state/summary，格式json/csv/md，行白名单6字段不带凭证与证据内容，目的地只落local-evidence外部挡，用途必填，清单行数+校验和钉版，导出只读不改状态不删原件，单次379限速10提案，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-export-precondition-awaiting-receipts"}
 for f in FALSE_FLAGS: d[f]=False
 return d
def validate(d):
 b=[]; t=d["totals"]
 if t["orders"]!=92 or t["specs"]!=379 or t["export_fields"]!=9: b.append("shape")
 if t["row_fields"]!=6 or t["types"]!=4 or t["formats"]!=3 or t["gates"]!=11: b.append("gates")
 if t["row_max"]!=379 or t["rate_max"]!=10: b.append("limits")
 if t["ledger377_specs"]!=377 or t["outside_ledger_specs"]!=2: b.append("ledger")
 if not t["upstream_match"]: b.append("upstream")
 if t["true_receipts"] or t["true_exports"] or t["counted"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 if sc["empty_summary"]["summary"]["not-arrived"]!=379: b.append("empty")
 if sc["full_archived_json"]["summary"]["archived"]!=379: b.append("full-archived")
 if sc["full_archived_json"]["manifest_rows"]!=379 or sc["full_archived_json"]["counted"]!=379: b.append("full")
 if sc["full_archived_json"]["closed"]!=0 or not sc["full_archived_json"]["checksum"]: b.append("full-close")
 if sc["full_counted_csv"]["manifest_rows"]!=379 or sc["full_counted_md"]["manifest_rows"]!=379: b.append("formats")
 if len({sc[k]["checksum"] for k in
     ("full_archived_json","full_counted_csv","full_counted_md")})!=3: b.append("checksum-formats")
 if any(set(r)!=set(ROW_FIELDS) for r in sc["full_archived_json"]["preview"]): b.append("whitelist")
 if sc["commander_full"]["manifest_rows"]!=379: b.append("commander")
 if sc["james_summary"]["summary"]["counted"]!=379 or sc["james_summary"]["manifest_rows"]!=0: b.append("james")
 if sc["by_state_returned"]["manifest_rows"]!=1 or sc["by_order"]["manifest_rows"]!=1: b.append("by")
 if sc["checksum_match"]["manifest_rows"]!=379 or sc["checksum_match"]["invalid"]: b.append("checksum-match")
 if sc["duplicate_idempotent"]["dup_exports"]!=1: b.append("dup")
 for k in ("james_full_blocked","public_blocked","unknown_seat_blocked",
           "by_state_all_blocked","unknown_state","unknown_order",
           "external_destination","format_zip","purpose_missing","type_illegal",
           "checksum_mismatch","export_ref_reused","rate_over","mutate_claimed",
           "delete_original","field_missing","credential_key","price_field",
           "closed_claim","commercial_claim"):
  if not sc[k]["invalid"] or sc[k]["manifest_rows"]!=0: b.append(k)
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--dispatch","--register","--close","--accept","--supply","--capture","--lake","--show-card","--confirm","--deliver","--return","--archive","--delete","--query","--export")):
  print("拒绝：只读本地不派发不销账不真导出"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义回执导出前置包（未发送）\n\n379封逐封导出规格9字段、行白名单6字段、类型4种格式3种，登记席全量、裁席本席明细+全汇总、james只汇总、公开挡，目的地只落local-evidence，用途必填，清单校验和钉版，真回执0真导出0计入0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
