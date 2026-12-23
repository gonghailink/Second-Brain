#!/usr/bin/env python3
"""语义回执归档前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。投递/到场/确认/回送只判流转——回执归档（终局留存）
无一处实算：哪类封可归档（已计入approved终局封/已回送作废历史封）、
pending未回送/未确认/缺席封能不能抢先归档、谁归档（登记席vs裁席自归）、
归档字段钉哪版指纹、哈希链怎样串防篡改、重复归档幂等、保留期多久、
归档后删除谁批（双批）、夜里离线挂队（同名件0、开关账「语义回执归档」
命中0）。本包真调用回送return_gate()逐封判counted/returned集，不复制
上游判定、不改上游本体；只读本地不派发不销账不验收不供数不入湖不首抓
不弹卡不售卖不收费不删除，商用升James price=null。
接口卡五栏：
 输入 379封归档规格+回执/投递/确认/回送条目SIM+归档条目SIM（archive_ref/
      归档席/通道/类别/保留期/双批删除声明/指纹/哈希链/夜里离线）；
 输出 逐封归档规格/已归档-挂队-无效分类/逐景判定/真状态；
 字段 specs/archive_fields/categories/gates/totals/scenes/plan/operator；
 错误态 pending未回送抢先归档/未确认归档/缺席归档/类别错配/裁席自归/
        聊天转述通道/保留期漂移/双批删除未声明/哈希链断/指纹不钉本体/
        archive_ref跨封复用/未知封/凭证键/价格字段/宣称；
 验收 verify全绿+真回执0+真归档0+计入0+已销账0+真数未动+--archive拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
from receipt_arrival_precondition_2026_12_23 import sim_arrivals
from receipt_confirmation_precondition_2026_12_23 import sim_acks,receipt_fp
from receipt_delivery_precondition_2026_12_23 import sim_deliveries,full as delivery_full,one as delivery_one
from receipt_return_precondition_2026_12_23 import (
    specs as return_specs,sim_returns,return_gate,one as return_one)
OUT=HERE/"receipt-archive-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-archive-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"; CHANNEL="mesh-repo-events"; RETENTION_DAYS=2555
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched","deleted"]
ARCHIVE_FIELDS=["order_id","sheet_index","letter_ref","archive_ref","archiver",
 "channel","category","retention_days","delete_dual_approval",
 "receipt_fingerprint","prev_archive_hash"]
CATEGORIES=["counted-final","returned-history"]
GATES=["archive-eleven-fields-complete","archiver-eq-registrar-ne-ruler",
 "channel-mesh-repo-events-only","archivable-counted-or-returned-only",
 "pending-unacked-absent-not-archivable","category-matches-counted-or-returned",
 "retention-2555d-delete-dual-approval-never-delete-original",
 "hash-chain-prev-linked-genesis-first","duplicate-archive-idempotent",
 "archive-ne-closed-ne-deleted"]
def specs():
 return [{**s,"archive_fields":len(ARCHIVE_FIELDS),"archive_channel":CHANNEL,
          "retention_days":RETENTION_DAYS,"categories":CATEGORIES}
         for s in return_specs()]
def _chain(prev):
 return "GENESIS" if prev is None else hashlib.sha256(
  (prev["archive_ref"]+prev["letter_ref"]).encode()).hexdigest()[:12]
def sim_archives(receipts,category="counted-final"):
 out=[]; prev=None
 for r in receipts:
  a={"order_id":r["order_id"],"sheet_index":r["sheet_index"],
   "letter_ref":r["letter_ref"],"archive_ref":f"ARC-{r['letter_ref']}",
   "archiver":OPERATOR,"channel":CHANNEL,"category":category,
   "retention_days":RETENTION_DAYS,"delete_dual_approval":True,
   "receipt_fingerprint":receipt_fp(r),"prev_archive_hash":_chain(prev)}
  out.append(a); prev=a
 return out
def _key(x): return (x.get("order_id"),x.get("sheet_index"),x.get("letter_ref"))
def archive_gate(entry=None):
 """归档闸SIM：逐封真调用上游return_gate单封子集判counted/returned，
    只有已计入终局封与已回送历史封可归档，pending未回送/未确认/缺席挡；
    哈希链串联、夜里/离线挂队，closed恒0、deleted恒false。"""
 e=entry or {}; rs=list(e.get("receipts") or [])
 dlvs=list(e.get("deliveries") or []); acks=list(e.get("acks") or [])
 rets=list(e.get("returns") or []); arcs=list(e.get("archives") or [])
 dispatched=list(e.get("dispatched_orders") or [])
 by_key={_key(r):r for r in rs}
 invalid=[]; archived=0; queued=0; dup=0; seen_ref={}; prev=None
 for a in arcs:
  if any(a.get(f) is None or a.get(f)=="" for f in ARCHIVE_FIELDS):
   invalid.append("archive-field-missing"); continue
  key=_key(a); r=by_key.get(key)
  if r is None:
   invalid.append("archive-unknown-receipt"); continue
  if a["archive_ref"] in seen_ref:
   if seen_ref[a["archive_ref"]]==key: dup+=1; continue
   invalid.append("archive-ref-reused-across-receipts"); continue
  bad=[]
  if a["archiver"]!=OPERATOR: bad.append("archiver-not-registrar")
  if a["archiver"]==r.get("ruler"): bad.append("ruler-self-archive")
  if a["channel"]!=CHANNEL: bad.append("channel-not-mesh-repo-events")
  if a["category"] not in CATEGORIES: bad.append("category-illegal")
  if a["retention_days"]!=RETENTION_DAYS: bad.append("retention-drift")
  if a["delete_dual_approval"] is not True: bad.append("delete-dual-approval-undeclared")
  if a["receipt_fingerprint"]!=receipt_fp(r): bad.append("fingerprint-mismatch")
  if a["prev_archive_hash"]!=_chain(prev): bad.append("hash-chain-broken")
  if bad: invalid+=bad; continue
  sub=return_gate({"dispatched_orders":dispatched,"receipts":[r],
   "deliveries":[d for d in dlvs if _key(d)==key],
   "acks":[x for x in acks if _key(x)==key],
   "returns":[x for x in rets if _key(x)==key]})
  if a["category"]=="counted-final" and sub["counted"]<1:
   invalid.append("category-mismatch-not-counted"); continue
  if a["category"]=="returned-history" and sub["returned"]<1:
   invalid.append("category-mismatch-not-returned"); continue
  seen_ref[a["archive_ref"]]=key; prev=a
  if e.get("night") or e.get("offline"):
   queued+=1; continue
  archived+=1
 up=return_gate({"dispatched_orders":dispatched,"receipts":rs,
  "deliveries":dlvs,"acks":acks,"returns":rets,
  **{k:e[k] for k in ("credential","token","price","claimed_closed","claimed_commercial") if k in e}})
 return {"archived":archived,"queued":queued,"dup_archives":dup,
  "counted":up["counted"],"returned":up["returned"],
  "complete_orders":up["complete_orders"],"pending":up["pending"],
  "waiting_ack":up["waiting_ack"],
  "invalid":sorted(set(invalid+up["invalid"] if not arcs else invalid)),
  "closed":0,"deleted":False,"next_batch_unlocked":0,"executable":False}
def one_counted(akw=None):
 e=delivery_one(); r=e["receipts"][0]
 a=sim_archives([r])[0]; a.update(akw or {}); e["archives"]=[a]; e["returns"]=[]
 return e
def one_returned(akw=None,category="returned-history"):
 e=return_one(rkw={"decision":"reject"}); r=e["receipts"][0]
 a=sim_archives([r],category=category)[0]; a.update(akw or {}); e["archives"]=[a]
 return e
def scenes():
 s={}; s["none"]=archive_gate({})
 full=delivery_full(); full["returns"]=[]
 full["archives"]=sim_archives(full["receipts"])
 s["full379_counted_archived"]=archive_gate(full)
 s["counted_one_archived"]=archive_gate(one_counted())
 s["returned_history_archived"]=archive_gate(one_returned())
 # pending未回送抢先归档
 e=return_one(rkw={"decision":"reject"}); e["returns"]=[]
 e["archives"]=sim_archives(e["receipts"],category="returned-history")
 s["pending_not_returned"]=archive_gate(e)
 e=delivery_one(); e["acks"]=[]; e["returns"]=[]
 e["archives"]=sim_archives(e["receipts"])
 s["unacked_not_archivable"]=archive_gate(e)
 e=delivery_one(); e["deliveries"]=[]; e["returns"]=[]
 e["archives"]=sim_archives(e["receipts"])
 s["absent_not_archivable"]=archive_gate(e)
 s["counted_as_returned_history"]=archive_gate(one_counted({"category":"returned-history"}))
 s["returned_as_counted_final"]=archive_gate(one_returned(category="counted-final"))
 s["category_illegal"]=archive_gate(one_counted({"category":"misc"}))
 s["chat_channel"]=archive_gate(one_counted({"channel":"chat-relay"}))
 s["ruler_self_archive"]=archive_gate(one_counted({"archiver":"commander"}))
 s["archiver_not_registrar"]=archive_gate(one_counted({"archiver":"james"}))
 s["retention_drift"]=archive_gate(one_counted({"retention_days":365}))
 s["dual_approval_undeclared"]=archive_gate(one_counted({"delete_dual_approval":False}))
 s["hash_chain_broken"]=archive_gate(one_counted({"prev_archive_hash":"deadbeef0000"}))
 s["fingerprint_mismatch"]=archive_gate(one_counted({"receipt_fingerprint":"000000000000"}))
 s["archive_field_missing"]=archive_gate(one_counted({"archive_ref":""}))
 e=one_counted(); a=e["archives"][0]
 s["duplicate_archive_idempotent"]=archive_gate({**e,"archives":[a,dict(a)]})
 rs2=sim_arrivals()[:2]; aa=sim_archives(rs2)
 aa[1]=dict(aa[1],archive_ref=aa[0]["archive_ref"])
 s["archive_ref_reused"]=archive_gate(
   {"dispatched_orders":[r["order_id"] for r in rs2],"receipts":rs2,
    "deliveries":sim_deliveries(rs2),"acks":sim_acks(rs2),"returns":[],
    "archives":aa})
 s["unknown_receipt"]=archive_gate({"dispatched_orders":[],"receipts":[],
   "deliveries":[],"acks":[],"returns":[],"archives":[a]})
 s["night_queued"]=archive_gate({**one_counted(),"night":True})
 s["offline_queued"]=archive_gate({**one_counted(),"offline":True})
 s["credential_key"]=archive_gate({**delivery_full(),"returns":[],"credential":"x"})
 s["price_field"]=archive_gate({**delivery_full(),"returns":[],"price":1})
 s["closed_claim"]=archive_gate({**delivery_full(),"returns":[],"claimed_closed":True})
 s["commercial_claim"]=archive_gate({**delivery_full(),"returns":[],"claimed_commercial":True})
 return s
def build():
 sp=specs(); sc=scenes()
 rt=json.loads((HERE/"receipt-return-precondition-status-2026-12-23.json").read_text())
 totals={"orders":92,"specs":len(sp),"archive_fields":len(ARCHIVE_FIELDS),
  "categories":len(CATEGORIES),"gates":len(GATES),"channel":CHANNEL,
  "retention_days":RETENTION_DAYS,
  "ledger377_specs":sum(1 for x in sp if x["in_ledger377"]),
  "outside_ledger_specs":sum(1 for x in sp if not x["in_ledger377"]),
  "upstream_match":rt["totals"]["specs"]==379 and rt["totals"]["true_receipts"]==0
    and rt["totals"]["counted"]==0,
  "true_dispatched":0,"true_receipts":0,"true_archived":0,"counted":0,
  "queued":0,"closed":0,"next_batch_unlocked":0}
 fp=hashlib.sha256(json.dumps([sp,ARCHIVE_FIELDS,CATEGORIES,GATES],sort_keys=True).encode()).hexdigest()[:12]
 d={"specs":sp,"archive_fields":ARCHIVE_FIELDS,"categories":CATEGORIES,"gates":GATES,
    "totals":totals,"scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"归档≠已关闭≠已删除≠已销账≠下批解锁；可归档两类已计入终局/已回送历史，pending未回送/未确认/缺席不归档，归档席=登记席裁席自归不算，通道信即门铃仓内信件聊天转述不算，保留期2555天提案到期删除须指挥官+James双批永不删原件，哈希链串联，夜里离线挂队，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-archive-precondition-awaiting-receipts"}
 for f in FALSE_FLAGS: d[f]=False
 return d
def validate(d):
 b=[]; t=d["totals"]
 if t["orders"]!=92 or t["specs"]!=379 or t["archive_fields"]!=11: b.append("shape")
 if t["categories"]!=2 or t["gates"]!=10 or t["channel"]!=CHANNEL or t["retention_days"]!=2555: b.append("gates")
 if t["ledger377_specs"]!=377 or t["outside_ledger_specs"]!=2: b.append("ledger")
 if not t["upstream_match"]: b.append("upstream")
 if t["true_receipts"] or t["true_archived"] or t["counted"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 if sc["full379_counted_archived"]["archived"]!=379: b.append("full-archived")
 if sc["full379_counted_archived"]["counted"]!=379 or sc["full379_counted_archived"]["closed"]!=0: b.append("full")
 if sc["full379_counted_archived"]["deleted"] is not False: b.append("full-deleted")
 if sc["counted_one_archived"]["archived"]!=1 or sc["counted_one_archived"]["counted"]!=1: b.append("counted-one")
 if sc["returned_history_archived"]["archived"]!=1 or sc["returned_history_archived"]["returned"]!=1: b.append("returned-history")
 if sc["returned_history_archived"]["counted"]!=0: b.append("returned-not-counted")
 if sc["duplicate_archive_idempotent"]["archived"]!=1 or sc["duplicate_archive_idempotent"]["dup_archives"]!=1: b.append("dup")
 for k in ("night_queued","offline_queued"):
  if sc[k]["queued"]!=1 or sc[k]["archived"]!=0: b.append(k)
 for k in ("pending_not_returned","unacked_not_archivable","absent_not_archivable",
           "counted_as_returned_history","returned_as_counted_final","category_illegal",
           "chat_channel","ruler_self_archive","archiver_not_registrar",
           "retention_drift","dual_approval_undeclared","hash_chain_broken",
           "fingerprint_mismatch","archive_field_missing","unknown_receipt",
           "credential_key","price_field","closed_claim","commercial_claim"):
  if not sc[k]["invalid"] or sc[k]["archived"]!=0: b.append(k)
 if not sc["archive_ref_reused"]["invalid"] or sc["archive_ref_reused"]["archived"]!=1: b.append("archive_ref_reused")
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--dispatch","--register","--close","--accept","--supply","--capture","--lake","--show-card","--confirm","--deliver","--return","--archive","--delete")):
  print("拒绝：只读本地不派发不销账不归档不删除"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义回执归档前置包（未发送）\n\n379封逐封归档规格11字段、可归档两类已计入终局/已回送历史、pending未回送/未确认/缺席不归档、归档席=登记席、通道信即门铃仓内信件、保留期2555天提案双批删除、哈希链串联，真回执0真归档0计入0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
