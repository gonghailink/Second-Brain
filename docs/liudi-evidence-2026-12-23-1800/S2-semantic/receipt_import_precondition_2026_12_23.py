#!/usr/bin/env python3
"""语义回执导入前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。投递/到场/确认/回送/归档/查询/导出只判流转、
终局留存、逐查与整批导出——导入面（导出清单回程核验）无一处实算：
谁能导入（登记席全量vs裁席本席明细+汇总vs james只汇总vs公开）、来源
白名单（只收本地证据面导出清单vs外部文件）、格式/行字段白名单防凭证与
证据内容混入、清单校验和与行数钉版防篡改、行状态与当前派生状态不符
（过期清单）怎样挡、未知封/重复行/越席导他人封怎样挡、重复导入幂等、
限额、导入改不改状态/覆盖/删原件（同名件0、开关账「语义回执导入」命中0）。
本包真调用导出export_gate()生成清单校验和、查询_states()派生逐封当前
状态、archive_gate()得计入/归档总数，不复制流转判定、不改上游本体；
只读本地不派发不销账不验收不供数不入湖不首抓不弹卡不售卖不收费不删除，
商用升James price=null。
接口卡五栏：
 输入 379封导入规格+回执/投递/确认/回送/归档条目SIM+导入条目SIM（导入席/
      类型/格式/来源/用途/import_ref/限速计数/清单行数/清单校验和）+导入行SIM；
 输出 逐封导入规格/状态汇总/导入核验(行数+校验和)/逐景判定/真状态；
 字段 specs/import_fields/row_fields/types/formats/states/gates/totals/scenes/plan/operator；
 错误态 公开导入/未知席/james明细导入/外部来源/格式非法/用途缺/校验和行数不符/
        过期状态/未知封/重复行/全量缺封/越席行/多余字段/类型非法/限速超限/
        import_ref异导复用/覆盖删原件宣称/凭证键/价格字段/宣称；
 验收 verify全绿+真回执0+真导入0+计入0+已销账0+真数未动+--import拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
from receipt_delivery_precondition_2026_12_23 import full as delivery_full
from receipt_return_precondition_2026_12_23 import one as return_one
from receipt_archive_precondition_2026_12_23 import (
    specs as archive_specs,sim_archives,archive_gate)
from receipt_query_precondition_2026_12_23 import _states,RESULT_FIELDS,STATES
from receipt_export_precondition_2026_12_23 import export_gate,_render,_x
OUT=HERE/"receipt-import-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-import-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"; ROW_MAX=379; RATE_MAX=10
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched","deleted"]
IMPORT_FIELDS=["importer","import_type","format","source","purpose",
 "import_ref","rate_count","manifest_rows","manifest_checksum"]
ROW_FIELDS=RESULT_FIELDS
TYPES=["full","partial","summary"]
FORMATS=["json","csv","md"]
GATES=["import-nine-fields-complete","registrar-full-commander-own-detail-james-summary-only",
 "public-and-unknown-seat-blocked","type-format-whitelist-json-csv-md",
 "source-local-evidence-only-external-blocked",
 "row-field-whitelist-no-credential-no-evidence-content","purpose-required",
 "manifest-rows-checksum-pinned","row-state-matches-current-stale-manifest-blocked",
 "import-verify-only-no-mutation-no-overwrite-no-delete-original",
 "duplicate-import-idempotent-row-max379-rate-max10-proposal",
 "import-ne-counted-ne-closed"]
def specs():
 return [{**s,"import_fields":len(IMPORT_FIELDS),"row_fields":ROW_FIELDS,
          "types":TYPES,"formats":FORMATS,"row_max":ROW_MAX,"rate_max":RATE_MAX}
         for s in archive_specs()]
def _checksum(rows,fmt):
 return hashlib.sha256(_render(rows,fmt).encode()).hexdigest()[:16]
def import_gate(entry=None):
 """导入闸SIM：登记席全量、裁席commander本席明细+全汇总、james只汇总
    计数明细挡、公开/未知席挡；来源只收local-evidence外部挡，用途必填，
    清单行数+校验和钉版，行状态须与当前派生状态对版（过期清单挡），
    导入只核验不改状态不覆盖不删原件，closed恒0。"""
 e=entry or {}; q=dict(e.get("import") or {}); rows=list(e.get("rows") or [])
 invalid=[]
 for k in ("credential","token","price","claimed_closed","claimed_commercial"):
  if k in e: invalid.append(k.replace("_","-"))
 if any(q.get(f) is None or q.get(f)=="" for f in IMPORT_FIELDS):
  invalid.append("import-field-missing")
 importer=q.get("importer"); itype=q.get("import_type"); fmt=q.get("format")
 if importer not in (OPERATOR,"commander","james"):
  invalid.append("importer-not-allowed")
 if itype not in TYPES: invalid.append("type-illegal")
 if fmt not in FORMATS: invalid.append("format-illegal")
 if q.get("source")!="local-evidence":
  invalid.append("source-external-blocked")
 if not isinstance(q.get("rate_count"),int) or q.get("rate_count",0)>RATE_MAX:
  invalid.append("rate-over-max")
 if e.get("mutate"): invalid.append("import-mutation-claimed")
 if e.get("overwrite"): invalid.append("overwrite-claimed")
 if e.get("delete_original"): invalid.append("delete-original-claimed")
 if itype in ("full","partial") and importer=="james":
  invalid.append("james-detail-blocked-summary-only")
 if itype=="summary" and rows: invalid.append("summary-rows-blocked")
 if len(rows)>ROW_MAX: invalid.append("row-over-max")
 seen={p.get("import_ref"):p for p in e.get("prior_imports") or []}
 dup=0
 if q.get("import_ref") in seen:
  if seen[q["import_ref"]]==q: dup=1
  else: invalid.append("import-ref-reused-different-import")
 current={(r["order_id"],r["sheet_index"]):r for r in _states(e)}
 keys=[]
 for r in rows:
  if set(r)!=set(ROW_FIELDS): invalid.append("row-field-not-whitelist"); continue
  key=(r["order_id"],r["sheet_index"]); keys.append(key)
  if key not in current: invalid.append("row-unknown-receipt"); continue
  if r!=current[key]: invalid.append("row-state-stale-manifest")
  if importer=="commander" and r["ruler"]!="commander":
   invalid.append("row-over-seat")
 if len(keys)!=len(set(keys)): invalid.append("row-duplicate")
 if itype=="full" and importer in (OPERATOR,"commander"):
  want={k for k,r in current.items()
        if importer==OPERATOR or r["ruler"]=="commander"}
  if set(keys)!=want: invalid.append("full-manifest-incomplete")
 if q.get("manifest_rows")!=len(rows):
  invalid.append("manifest-rows-mismatch")
 checksum=_checksum(rows,fmt) if fmt in FORMATS and all(
   set(r)==set(ROW_FIELDS) for r in rows) else ""
 if q.get("manifest_checksum") and checksum and q["manifest_checksum"]!=checksum:
  invalid.append("manifest-checksum-mismatch")
 summary={st:sum(1 for r in current.values() if r["state"]==st) for st in STATES}
 up=archive_gate({k:e[k] for k in
   ("dispatched_orders","receipts","deliveries","acks","returns","archives") if k in e})
 ok=not invalid
 return {"summary":summary,"verified_rows":len(rows) if ok else 0,
  "checksum":checksum if ok else "","preview":rows[:3] if ok else [],
  "dup_imports":dup,"counted":up["counted"],"archived":up["archived"],
  "invalid":sorted(set(invalid)),"closed":0,"next_batch_unlocked":0,
  "executable":False}
def _i(rows,fmt="json",**kw):
 q={"importer":OPERATOR,"import_type":"full","format":fmt,
    "source":"local-evidence","purpose":"receipt-ledger-audit",
    "import_ref":"IMP-1","rate_count":1,"manifest_rows":len(rows),
    "manifest_checksum":_checksum(rows,fmt)}
 q.update(kw); return q
def _full_archived():
 e=delivery_full(); e["returns"]=[]
 e["archives"]=sim_archives(e["receipts"]); return e
def scenes():
 s={}
 empty=_states({})
 s["empty_summary"]=import_gate({"import":_i([],import_type="summary"),"rows":[]})
 s["empty_full"]=import_gate({"import":_i(empty),"rows":empty})
 fa=_full_archived(); rows=_states(fa)
 s["full_archived_json"]=import_gate({**fa,"import":_i(rows),"rows":rows})
 fc={**delivery_full(),"returns":[]}; rows_c=_states(fc)
 s["full_counted_csv"]=import_gate({**fc,"import":_i(rows_c,"csv"),"rows":rows_c})
 s["full_counted_md"]=import_gate({**fc,"import":_i(rows_c,"md"),"rows":rows_c})
 s["partial3"]=import_gate({**fc,"import":_i(rows_c[:3],import_type="partial"),
   "rows":rows_c[:3]})
 s["commander_full"]=import_gate({**fc,"import":_i(rows_c,importer="commander"),
   "rows":rows_c})
 s["james_summary"]=import_gate({**fc,"import":_i([],importer="james",
   import_type="summary"),"rows":[]})
 s["james_full_blocked"]=import_gate({**fc,"import":_i(rows_c,importer="james"),
   "rows":rows_c})
 s["public_blocked"]=import_gate({"import":_i([],importer="public",
   import_type="summary"),"rows":[]})
 s["unknown_seat_blocked"]=import_gate({"import":_i([],importer="nobody",
   import_type="summary"),"rows":[]})
 over=[dict(rows_c[0],ruler="james")]
 s["over_seat_row"]=import_gate({**fc,"import":_i(over,importer="commander",
   import_type="partial"),"rows":over})
 stale=[dict(rows_c[0],state="not-arrived")]
 s["stale_state"]=import_gate({**fc,"import":_i(stale,import_type="partial"),
   "rows":stale})
 unknown=[dict(rows_c[0],order_id="S2-ORD-999")]
 s["unknown_receipt"]=import_gate({**fc,"import":_i(unknown,import_type="partial"),
   "rows":unknown})
 extra=[dict(rows_c[0],evidence="x")]
 s["extra_field"]=import_gate({**fc,"import":_i(rows_c[:1],import_type="partial"),
   "rows":extra})
 dup_rows=rows_c[:1]*2
 s["duplicate_row"]=import_gate({**fc,"import":_i(dup_rows,import_type="partial"),
   "rows":dup_rows})
 s["full_incomplete"]=import_gate({**fc,"import":_i(rows_c[:378]),"rows":rows_c[:378]})
 s["external_source"]=import_gate({"import":_i([],source="external-file",
   import_type="summary"),"rows":[]})
 s["format_zip"]=import_gate({"import":_i([],format="zip",import_type="summary",
   manifest_checksum="x"),"rows":[]})
 s["purpose_missing"]=import_gate({"import":_i([],purpose="",
   import_type="summary"),"rows":[]})
 s["type_illegal"]=import_gate({"import":_i([],import_type="restore"),"rows":[]})
 s["checksum_mismatch"]=import_gate({**fc,"import":_i(rows_c,
   manifest_checksum="deadbeefdeadbeef"),"rows":rows_c})
 s["rows_mismatch"]=import_gate({**fc,"import":_i(rows_c,manifest_rows=378),
   "rows":rows_c})
 q=_i([],import_type="summary")
 s["duplicate_idempotent"]=import_gate({"import":q,"rows":[],
   "prior_imports":[dict(q)]})
 s["import_ref_reused"]=import_gate({"import":_i([],import_type="summary",
   purpose="other"),"rows":[],"prior_imports":[q]})
 s["rate_over"]=import_gate({"import":_i([],import_type="summary",
   rate_count=11),"rows":[]})
 s["overwrite_claimed"]=import_gate({"import":_i([],import_type="summary"),
   "rows":[],"overwrite":True})
 s["delete_original"]=import_gate({"import":_i([],import_type="summary"),
   "rows":[],"delete_original":True})
 s["field_missing"]=import_gate({"import":_i([],import_type="summary",
   import_ref=""),"rows":[]})
 s["credential_key"]=import_gate({"import":_i([],import_type="summary"),
   "rows":[],"credential":"x"})
 s["price_field"]=import_gate({"import":_i([],import_type="summary"),
   "rows":[],"price":1})
 s["closed_claim"]=import_gate({"import":_i([],import_type="summary"),
   "rows":[],"claimed_closed":True})
 s["commercial_claim"]=import_gate({"import":_i([],import_type="summary"),
   "rows":[],"claimed_commercial":True})
 return s
def build():
 sp=specs(); sc=scenes()
 et=json.loads((HERE/"receipt-export-precondition-status-2026-12-23.json").read_text())
 totals={"orders":92,"specs":len(sp),"import_fields":len(IMPORT_FIELDS),
  "row_fields":len(ROW_FIELDS),"types":len(TYPES),"formats":len(FORMATS),
  "states":len(STATES),"gates":len(GATES),"row_max":ROW_MAX,"rate_max":RATE_MAX,
  "ledger377_specs":sum(1 for x in sp if x["in_ledger377"]),
  "outside_ledger_specs":sum(1 for x in sp if not x["in_ledger377"]),
  "upstream_match":et["totals"]["specs"]==379 and et["totals"]["true_receipts"]==0
    and et["totals"]["true_exports"]==0,
  "true_dispatched":0,"true_receipts":0,"true_imports":0,"counted":0,
  "closed":0,"next_batch_unlocked":0}
 fp=hashlib.sha256(json.dumps([sp,IMPORT_FIELDS,ROW_FIELDS,TYPES,FORMATS,GATES],sort_keys=True).encode()).hexdigest()[:12]
 d={"specs":sp,"import_fields":IMPORT_FIELDS,"row_fields":ROW_FIELDS,
    "types":TYPES,"formats":FORMATS,"states":STATES,"gates":GATES,"totals":totals,
    "scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"导入核验≠已确认≠已计入≠已归档≠已销账；登记席全量、裁席本席明细+全汇总、james只汇总、公开挡，类型full/partial/summary，格式json/csv/md，来源只收local-evidence外部挡，行白名单6字段不带凭证与证据内容，用途必填，清单行数+校验和钉版，行状态对版过期清单挡，导入只核验不改状态不覆盖不删原件，单次379限速10提案，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-import-precondition-awaiting-receipts"}
 for f in FALSE_FLAGS: d[f]=False
 return d
def validate(d):
 b=[]; t=d["totals"]
 if t["orders"]!=92 or t["specs"]!=379 or t["import_fields"]!=9: b.append("shape")
 if t["row_fields"]!=6 or t["types"]!=3 or t["formats"]!=3 or t["gates"]!=12: b.append("gates")
 if t["row_max"]!=379 or t["rate_max"]!=10: b.append("limits")
 if t["ledger377_specs"]!=377 or t["outside_ledger_specs"]!=2: b.append("ledger")
 if not t["upstream_match"]: b.append("upstream")
 if t["true_receipts"] or t["true_imports"] or t["counted"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 if sc["empty_summary"]["summary"]["not-arrived"]!=379: b.append("empty")
 if sc["empty_full"]["verified_rows"]!=379: b.append("empty-full")
 if sc["full_archived_json"]["summary"]["archived"]!=379: b.append("full-archived")
 if sc["full_archived_json"]["verified_rows"]!=379 or sc["full_archived_json"]["counted"]!=379: b.append("full")
 if sc["full_archived_json"]["closed"]!=0 or not sc["full_archived_json"]["checksum"]: b.append("full-close")
 if sc["full_counted_csv"]["verified_rows"]!=379 or sc["full_counted_md"]["verified_rows"]!=379: b.append("formats")
 if len({sc[k]["checksum"] for k in
     ("full_archived_json","full_counted_csv","full_counted_md")})!=3: b.append("checksum-formats")
 if any(set(r)!=set(ROW_FIELDS) for r in sc["full_archived_json"]["preview"]): b.append("whitelist")
 if sc["partial3"]["verified_rows"]!=3: b.append("partial")
 if sc["commander_full"]["verified_rows"]!=379: b.append("commander")
 if sc["james_summary"]["summary"]["counted"]!=379 or sc["james_summary"]["verified_rows"]!=0: b.append("james")
 if sc["duplicate_idempotent"]["dup_imports"]!=1: b.append("dup")
 for k in ("james_full_blocked","public_blocked","unknown_seat_blocked",
           "over_seat_row","stale_state","unknown_receipt","extra_field",
           "duplicate_row","full_incomplete","external_source","format_zip",
           "purpose_missing","type_illegal","checksum_mismatch","rows_mismatch",
           "import_ref_reused","rate_over","overwrite_claimed","delete_original",
           "field_missing","credential_key","price_field","closed_claim",
           "commercial_claim"):
  if not sc[k]["invalid"] or sc[k]["verified_rows"]!=0: b.append(k)
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--dispatch","--register","--close","--accept","--supply","--capture","--lake","--show-card","--confirm","--deliver","--return","--archive","--delete","--query","--export","--import")):
  print("拒绝：只读本地不派发不销账不真导入"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义回执导入前置包（未发送）\n\n379封逐封导入规格9字段、行白名单6字段、类型3种格式3种，登记席全量、裁席本席明细+全汇总、james只汇总、公开挡，来源只收local-evidence，用途必填，清单行数+校验和钉版，行状态对版过期清单挡，真回执0真导入0计入0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
