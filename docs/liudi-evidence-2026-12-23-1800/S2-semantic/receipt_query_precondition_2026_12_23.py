#!/usr/bin/env python3
"""语义回执查询前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。投递/到场/确认/回送/归档只判流转与终局留存——
查询面无一处实算：谁能查、单封/按单/按状态/汇总各返回什么、字段白名单
防凭证与证据内容外泄、越席查明细怎样挡、查询改不改状态、重复幂等、
限速分页、未知封/状态/单怎样回（同名件0、开关账「语义回执查询」命中0）。
本包真调用归档archive_gate()得计入/回送/pending/等ack总数、逐封真调用
回送return_gate()单封子集派生状态（archived>counted>returned>pending>
awaiting-ack>not-arrived），不复制流转判定、不改上游本体；只读本地不派发
不销账不验收不供数不入湖不首抓不弹卡不售卖不收费，商用升James price=null。
接口卡五栏：
 输入 379封查询规格+回执/投递/确认/回送/归档条目SIM+查询条目SIM（查询席/
      模式/状态过滤/单过滤/页码页长/query_ref/限速计数/改状态宣称）；
 输出 逐封查询规格/状态汇总/分页明细白名单行/逐景判定/真状态；
 字段 specs/query_fields/result_fields/states/gates/totals/scenes/plan/operator；
 错误态 公开查询/未知席/越席明细/未知状态/未知单/超页/限速超限/query_ref
        异查复用/改状态宣称/凭证键/价格字段/宣称；
 验收 verify全绿+真回执0+真查询0+计入0+已销账0+真数未动+--query拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
from receipt_arrival_precondition_2026_12_23 import sim_arrivals
from receipt_delivery_precondition_2026_12_23 import full as delivery_full,one as delivery_one
from receipt_return_precondition_2026_12_23 import return_gate,one as return_one
from receipt_archive_precondition_2026_12_23 import (
    specs as archive_specs,sim_archives,archive_gate,one_counted)
OUT=HERE/"receipt-query-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-query-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"; PAGE_MAX=10; RATE_MAX=60
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched","deleted"]
QUERY_FIELDS=["querier","mode","state_filter","order_filter","page","page_size","query_ref","rate_count"]
RESULT_FIELDS=["order_id","sheet_index","kind","ruler","in_ledger377","state"]
STATES=["archived","counted","returned","pending","awaiting-ack","not-arrived"]
GATES=["query-eight-fields-complete","registrar-full-detail-commander-own-detail-james-summary-only",
 "public-and-unknown-seat-blocked","result-field-whitelist-no-credential-no-evidence-content",
 "state-derived-from-upstream-gates","query-read-only-no-mutation-no-ack",
 "duplicate-query-idempotent","page-max10-rate-max60-proposal",
 "unknown-state-order-blocked","query-ne-counted-ne-closed"]
def specs():
 return [{**s,"query_fields":len(QUERY_FIELDS),"result_fields":RESULT_FIELDS,
          "states":STATES,"page_max":PAGE_MAX,"rate_max":RATE_MAX}
         for s in archive_specs()]
def _key(x): return (x.get("order_id"),x.get("sheet_index"),x.get("letter_ref"))
def _states(e):
 """逐封状态派生：归档条目命中且上游归档闸计入该封才archived，
    其余逐封真调用return_gate单封子集判counted/returned/pending/等ack。"""
 rs=list(e.get("receipts") or []); by_key={_key(r):r for r in rs}
 dlvs=list(e.get("deliveries") or []); acks=list(e.get("acks") or [])
 rets=list(e.get("returns") or []); arcs=list(e.get("archives") or [])
 dispatched=list(e.get("dispatched_orders") or [])
 arc_keys={_key(a) for a in arcs if a.get("archiver")==OPERATOR}
 out=[]
 for s in archive_specs():
  # 规格无letter_ref，以order+sheet对到场回执
  r=next((x for x in rs if x["order_id"]==s["order_id"]
          and x["sheet_index"]==s["sheet_index"]),None)
  if r is None:
   out.append({**{k:s[k] for k in RESULT_FIELDS[:-1]},"state":"not-arrived"}); continue
  key=_key(r)
  sub=return_gate({"dispatched_orders":dispatched,"receipts":[r],
   "deliveries":[d for d in dlvs if _key(d)==key],
   "acks":[a for a in acks if _key(a)==key],
   "returns":[x for x in rets if _key(x)==key]})
  if key in arc_keys and (sub["counted"]>=1 or sub["returned"]>=1): st="archived"
  elif sub["counted"]>=1: st="counted"
  elif sub["returned"]>=1: st="returned"
  elif sub["pending"]>=1: st="pending"
  elif sub["waiting_ack"]>=1: st="awaiting-ack"
  else: st="not-arrived"
  out.append({**{k:s[k] for k in RESULT_FIELDS[:-1]},"state":st})
 return out
def query_gate(entry=None):
 """查询闸SIM：登记席全查明细、裁席commander查本席明细+全汇总、
    james只汇总计数明细挡、公开/未知席挡；结果只出白名单6字段，
    查询只读不改状态不产生ack，closed恒0。"""
 e=entry or {}; q=dict(e.get("query") or {})
 invalid=[]
 for k in ("credential","token","price","claimed_closed","claimed_commercial"):
  if k in e: invalid.append(k.replace("_","-"))
 if any(q.get(f) is None or q.get(f)=="" for f in QUERY_FIELDS):
  invalid.append("query-field-missing")
 querier=q.get("querier"); mode=q.get("mode")
 if querier not in (OPERATOR,"commander","james"):
  invalid.append("querier-not-allowed")
 if mode not in ("summary","detail"): invalid.append("mode-illegal")
 if q.get("state_filter") not in STATES+["all"]: invalid.append("state-unknown")
 orders={s["order_id"] for s in archive_specs()}
 if q.get("order_filter") not in orders|{"all"}: invalid.append("order-unknown")
 if not isinstance(q.get("page"),int) or q.get("page",0)<1: invalid.append("page-illegal")
 if not isinstance(q.get("page_size"),int) or not 1<=q.get("page_size",0)<=PAGE_MAX:
  invalid.append("page-size-over-max")
 if not isinstance(q.get("rate_count"),int) or q.get("rate_count",0)>RATE_MAX:
  invalid.append("rate-over-max")
 if e.get("mutate"): invalid.append("query-mutation-claimed")
 if mode=="detail" and querier=="james": invalid.append("james-detail-blocked-summary-only")
 # query_ref异查复用：同ref不同查询内容挡，完全重复幂等
 seen={}
 for prev in e.get("prior_queries") or []:
  seen[prev.get("query_ref")]=prev
 dup=0
 if q.get("query_ref") in seen:
  if seen[q["query_ref"]]==q: dup=1
  else: invalid.append("query-ref-reused-different-query")
 rows=_states(e) if not invalid else []
 summary={st:sum(1 for r in rows if r["state"]==st) for st in STATES}
 filtered=[r for r in rows
   if q.get("state_filter") in ("all",r["state"])
   and q.get("order_filter") in ("all",r["order_id"])]
 if querier=="commander":
  filtered=[r for r in filtered if r["ruler"]=="commander"]
 total=len(filtered); page=q.get("page") or 1; size=q.get("page_size") or PAGE_MAX
 detail=[] if mode!="detail" or invalid else filtered[(page-1)*size:page*size]
 up=archive_gate({k:e[k] for k in
   ("dispatched_orders","receipts","deliveries","acks","returns","archives") if k in e})
 return {"summary":summary,"total":total,"detail":detail,"detail_rows":len(detail),
  "dup_queries":dup,"counted":up["counted"],"archived":up["archived"],
  "invalid":sorted(set(invalid)),"closed":0,"next_batch_unlocked":0,
  "executable":False}
def _q(**kw):
 q={"querier":OPERATOR,"mode":"summary","state_filter":"all","order_filter":"all",
    "page":1,"page_size":PAGE_MAX,"query_ref":"QRY-1","rate_count":1}
 q.update(kw); return q
def _full_archived():
 e=delivery_full(); e["returns"]=[]
 e["archives"]=sim_archives(e["receipts"]); return e
def scenes():
 s={}
 s["empty_summary"]=query_gate({"query":_q()})
 s["full_archived_summary"]=query_gate({**_full_archived(),"query":_q()})
 s["full_counted_detail_page1"]=query_gate({**delivery_full(),"returns":[],
   "query":_q(mode="detail",state_filter="counted")})
 s["full_counted_detail_page38"]=query_gate({**delivery_full(),"returns":[],
   "query":_q(mode="detail",state_filter="counted",page=38)})
 s["commander_detail"]=query_gate({**delivery_full(),"returns":[],
   "query":_q(querier="commander",mode="detail")})
 s["james_summary"]=query_gate({**delivery_full(),"returns":[],
   "query":_q(querier="james")})
 s["james_detail_blocked"]=query_gate({**delivery_full(),"returns":[],
   "query":_q(querier="james",mode="detail")})
 s["public_blocked"]=query_gate({"query":_q(querier="public")})
 s["unknown_seat_blocked"]=query_gate({"query":_q(querier="nobody")})
 e=return_one(rkw={"decision":"reject"})
 s["returned_state"]=query_gate({**e,"archives":[],"query":_q(mode="detail",state_filter="returned")})
 e=return_one(rkw={"decision":"reject"}); e["returns"]=[]
 s["pending_state"]=query_gate({**e,"archives":[],"query":_q(mode="detail",state_filter="pending")})
 e=delivery_one(); e["acks"]=[]
 s["awaiting_ack_state"]=query_gate({**e,"returns":[],"archives":[],
   "query":_q(mode="detail",state_filter="awaiting-ack")})
 s["order_filter"]=query_gate({**delivery_full(),"returns":[],
   "query":_q(mode="detail",order_filter="S2-ORD-001")})
 s["unknown_state"]=query_gate({"query":_q(state_filter="bogus")})
 s["unknown_order"]=query_gate({"query":_q(order_filter="S2-ORD-999")})
 s["page_size_over"]=query_gate({"query":_q(page_size=11)})
 s["rate_over"]=query_gate({"query":_q(rate_count=61)})
 s["mutate_claimed"]=query_gate({"query":_q(),"mutate":True})
 q=_q()
 s["duplicate_idempotent"]=query_gate({"query":q,"prior_queries":[dict(q)]})
 s["query_ref_reused"]=query_gate({"query":_q(mode="detail"),
   "prior_queries":[_q()]})
 s["field_missing"]=query_gate({"query":_q(query_ref="")})
 s["credential_key"]=query_gate({"query":_q(),"credential":"x"})
 s["price_field"]=query_gate({"query":_q(),"price":1})
 s["closed_claim"]=query_gate({"query":_q(),"claimed_closed":True})
 s["commercial_claim"]=query_gate({"query":_q(),"claimed_commercial":True})
 return s
def build():
 sp=specs(); sc=scenes()
 at=json.loads((HERE/"receipt-archive-precondition-status-2026-12-23.json").read_text())
 totals={"orders":92,"specs":len(sp),"query_fields":len(QUERY_FIELDS),
  "result_fields":len(RESULT_FIELDS),"states":len(STATES),"gates":len(GATES),
  "page_max":PAGE_MAX,"rate_max":RATE_MAX,
  "ledger377_specs":sum(1 for x in sp if x["in_ledger377"]),
  "outside_ledger_specs":sum(1 for x in sp if not x["in_ledger377"]),
  "upstream_match":at["totals"]["specs"]==379 and at["totals"]["true_receipts"]==0
    and at["totals"]["counted"]==0,
  "true_dispatched":0,"true_receipts":0,"true_queries":0,"counted":0,
  "closed":0,"next_batch_unlocked":0}
 fp=hashlib.sha256(json.dumps([sp,QUERY_FIELDS,RESULT_FIELDS,STATES,GATES],sort_keys=True).encode()).hexdigest()[:12]
 d={"specs":sp,"query_fields":QUERY_FIELDS,"result_fields":RESULT_FIELDS,
    "states":STATES,"gates":GATES,"totals":totals,
    "scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"查询≠已确认≠已计入≠已归档≠已销账；登记席全查明细、裁席本席明细+全汇总、james只汇总、公开挡，结果白名单6字段不带凭证与证据内容，查询只读不改状态不产生ack，单页10限速60提案，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-query-precondition-awaiting-receipts"}
 for f in FALSE_FLAGS: d[f]=False
 return d
def validate(d):
 b=[]; t=d["totals"]
 if t["orders"]!=92 or t["specs"]!=379 or t["query_fields"]!=8: b.append("shape")
 if t["result_fields"]!=6 or t["states"]!=6 or t["gates"]!=10: b.append("gates")
 if t["page_max"]!=10 or t["rate_max"]!=60: b.append("limits")
 if t["ledger377_specs"]!=377 or t["outside_ledger_specs"]!=2: b.append("ledger")
 if not t["upstream_match"]: b.append("upstream")
 if t["true_receipts"] or t["true_queries"] or t["counted"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 if sc["empty_summary"]["summary"]["not-arrived"]!=379: b.append("empty")
 if sc["full_archived_summary"]["summary"]["archived"]!=379: b.append("full-archived")
 if sc["full_archived_summary"]["counted"]!=379 or sc["full_archived_summary"]["closed"]!=0: b.append("full")
 if sc["full_counted_detail_page1"]["total"]!=379 or sc["full_counted_detail_page1"]["detail_rows"]!=10: b.append("page1")
 if sc["full_counted_detail_page38"]["detail_rows"]!=9: b.append("page38")
 if any(set(r)!=set(RESULT_FIELDS) for r in sc["full_counted_detail_page1"]["detail"]): b.append("whitelist")
 if sc["commander_detail"]["detail_rows"]!=10 or sc["james_summary"]["summary"]["counted"]!=379: b.append("seats")
 if sc["returned_state"]["total"]!=1 or sc["pending_state"]["total"]!=1: b.append("states-rp")
 if sc["awaiting_ack_state"]["total"]!=1 or sc["order_filter"]["total"]!=1: b.append("states-ao")
 if sc["duplicate_idempotent"]["dup_queries"]!=1: b.append("dup")
 for k in ("james_detail_blocked","public_blocked","unknown_seat_blocked",
           "unknown_state","unknown_order","page_size_over","rate_over",
           "mutate_claimed","query_ref_reused","field_missing",
           "credential_key","price_field","closed_claim","commercial_claim"):
  if not sc[k]["invalid"] or sc[k]["detail_rows"]!=0: b.append(k)
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--dispatch","--register","--close","--accept","--supply","--capture","--lake","--show-card","--confirm","--deliver","--return","--archive","--delete","--query")):
  print("拒绝：只读本地不派发不销账不真查询"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义回执查询前置包（未发送）\n\n379封逐封查询规格8字段、结果白名单6字段、状态6种派生自上游闸，登记席全查明细、裁席本席明细+全汇总、james只汇总、公开挡，单页10限速60提案，真回执0真查询0计入0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
