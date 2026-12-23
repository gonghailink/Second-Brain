#!/usr/bin/env python3
"""语义派单回执全链前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。派单登记只给92单规格、试点回执只判express8登记8单、
回执台账只数377封——92单逐单回程回执怎样钉回派单（未派先到/超额封/逐单
预期封数/同信跨单/登记席≠裁席）、全链回执齐≠已销账≠下批自动解锁、首单与
关闭核2封在台账377外怎样计，此前无一处实算（同名件0、开关账「派单回执全链」
命中0）。本包真调用派单登记orders()聚合，不复制判定不改上游；只读本地不派发
不销账不验收不供数不入湖不首抓不弹卡不售卖不收费，商用升James price=null。
接口卡五栏：
 输入 派单登记92单+已派单集SIM+回执条目SIM；
 输出 逐单预期回执封数/回执闸清单/逐景判定/指纹/真状态；
 字段 orders/gates/totals/scenes/plan/operator；
 错误态 未派先到/超额封/未知单/同信跨单/重复封/错席/带条件/驳回决定/
        证据验证数缺/登记席=裁席/凭证键/价格字段/已销账宣称/商用宣称；
 验收 verify全绿+真回执0+已销账0+真数未动+--register拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
from dispatch_registration_precondition_2026_12_23 import orders as upstream_orders
OUT=HERE/"dispatch-receipt-full-chain-precondition-status-2026-12-23.json"
PAGE=HERE/"dispatch-receipt-full-chain-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched"]
GATES=["order-dispatched-before-receipt","expected-count-per-order","unique-letter-ref","ruler-commander","decision-approve","unconditional","evidence-and-verify-present","registrar-ne-ruler","no-duplicate-receipt","full-chain-not-closed"]
def expected(o):
 return o["sheets"] if o["kind"]=="batch" else 1
def order_rows():
 return [{"order_id":o["order_id"],"step":o["step"],"kind":o["kind"],
          "expected_receipts":expected(o),
          "in_ledger377":o["kind"] in ("batch","card-script","card-announce")}
         for o in upstream_orders()]
def sim_receipts(rows=None):
 rows=rows or order_rows(); out=[]
 for r in rows:
  for i in range(r["expected_receipts"]):
   out.append({"order_id":r["order_id"],"sheet_index":i+1,
    "letter_ref":f"L-{r['order_id']}-{i+1}","ruler":"commander",
    "decision":"approve","conditional":False,
    "evidence_path":f"semantic-prototype/{r['order_id']}-evidence.md",
    "verify_count":"1/0","registrar":"liudi-s2"})
 return out
def receipt_gate(entry=None):
 """全链回执闸SIM：逐单预期封数对版只给计入资格，closed恒0不自动解锁。"""
 e=entry or {}; rows={r["order_id"]:r for r in order_rows()}
 dispatched=set(e.get("dispatched_orders") or []); rs=e.get("receipts") or []
 invalid=[]; counted=0; per={}
 refs=set(); seen=set()
 for r in rs:
  oid=r.get("order_id"); bad=[]
  if oid not in rows: bad.append("unknown-order")
  elif oid not in dispatched: bad.append("receipt-before-dispatch")
  key=(oid,r.get("sheet_index"))
  if key in seen: bad.append("duplicate-receipt")
  if r.get("letter_ref") in refs: bad.append("same-letter-cross-order")
  if r.get("ruler")!="commander": bad.append("wrong-seat")
  if r.get("decision")!="approve": bad.append("decision-not-approve")
  if r.get("conditional"): bad.append("conditional")
  if not r.get("evidence_path") or not r.get("verify_count"): bad.append("evidence-verify-missing")
  if r.get("registrar")==r.get("ruler") or not r.get("registrar"): bad.append("registrar-eq-ruler")
  seen.add(key); refs.add(r.get("letter_ref"))
  if bad: invalid+=bad; continue
  per[oid]=per.get(oid,0)+1
 for oid,c in per.items():
  if c>rows[oid]["expected_receipts"]:
   invalid.append("over-expected-count"); c=rows[oid]["expected_receipts"]
  counted+=c
 if "credential" in e or "token" in e: invalid.append("credential-key")
 if "price" in e: invalid.append("price-field")
 if e.get("claimed_closed"): invalid.append("closed-claim")
 if e.get("claimed_commercial"): invalid.append("commercial-claim")
 invalid=sorted(set(invalid))
 complete=sum(1 for oid,c in per.items() if c==rows[oid]["expected_receipts"])
 return {"counted":counted,"complete_orders":complete,"invalid":invalid,
         "closed":0,"next_batch_unlocked":0,"executable":False}
def full(**kw):
 rows=order_rows()
 e={"dispatched_orders":[r["order_id"] for r in rows],"receipts":sim_receipts(rows)}
 e.update(kw); return e
def mut(i,**kw):
 rs=sim_receipts(); rs[i].update(kw); return full(receipts=rs)
def scenes():
 rows=order_rows(); s={}
 s["none"]=receipt_gate({})
 s["full379_counted"]=receipt_gate(full())
 s["ledger377_only"]=receipt_gate(full(receipts=[r for r in sim_receipts()
   if r["order_id"] not in ("S2-ORD-001","S2-ORD-092")]))
 s["pilot8_only"]=receipt_gate(full(dispatched_orders=["S2-ORD-050"],
   receipts=[r for r in sim_receipts() if r["order_id"]=="S2-ORD-050"]))
 s["receipt_before_dispatch"]=receipt_gate(full(dispatched_orders=[]))
 s["partial_dispatch_partial_receipt"]=receipt_gate(full(
   dispatched_orders=["S2-ORD-001"],receipts=sim_receipts()[:1]))
 s["over_expected"]=receipt_gate(full(receipts=sim_receipts()+
   [dict(sim_receipts()[0],sheet_index=2,letter_ref="L-extra")]))
 s["unknown_order"]=receipt_gate(mut(0,order_id="S2-ORD-999"))
 rs=sim_receipts(); rs[1]=dict(rs[0]); s["duplicate_receipt"]=receipt_gate(full(receipts=rs))
 s["same_letter_cross_order"]=receipt_gate(mut(1,letter_ref=sim_receipts()[0]["letter_ref"]))
 s["wrong_seat"]=receipt_gate(mut(0,ruler="james"))
 s["conditional"]=receipt_gate(mut(0,conditional=True))
 s["decision_reject"]=receipt_gate(mut(0,decision="reject"))
 s["evidence_missing"]=receipt_gate(mut(0,evidence_path=""))
 s["registrar_eq_ruler"]=receipt_gate(mut(0,registrar="commander"))
 s["credential_key"]=receipt_gate(full(credential="x"))
 s["price_field"]=receipt_gate(full(price=1))
 s["closed_claim"]=receipt_gate(full(claimed_closed=True))
 s["commercial_claim"]=receipt_gate(full(claimed_commercial=True))
 return s
def build():
 rows=order_rows()
 led=json.loads((HERE/"dispatch-registration-precondition-status-2026-12-23.json").read_text())
 totals={"orders":len(rows),
  "expected_receipts":sum(r["expected_receipts"] for r in rows),
  "ledger377_receipts":sum(r["expected_receipts"] for r in rows if r["in_ledger377"]),
  "outside_ledger_orders":[r["order_id"] for r in rows if not r["in_ledger377"]],
  "outside_ledger_receipts":sum(r["expected_receipts"] for r in rows if not r["in_ledger377"]),
  "gates":len(GATES),
  "upstream_match":led["totals"]["orders"]==92 and led["totals"]["required_receipts"]==377
    and led["totals"]["true_dispatched"]==0,
  "true_dispatched":0,"true_receipts":0,"counted":0,"complete_orders":0,
  "closed":0,"next_batch_unlocked":0}
 fp=hashlib.sha256(json.dumps([rows,GATES],sort_keys=True).encode()).hexdigest()[:12]
 d={"orders":rows,"gates":GATES,"totals":totals,
    "scenes":[{"scene":k,**v} for k,v in scenes().items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"379封全计入≠已销账≠下批自动解锁；首单S2-ORD-001与关闭核S2-ORD-092各1封在台账377外单列待指挥官裁计法，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"dispatch-receipt-full-chain-precondition-awaiting-receipts"}
 for f in FALSE_FLAGS: d[f]=False
 return d
def validate(d):
 b=[]; t=d["totals"]
 if t["orders"]!=92 or t["expected_receipts"]!=379: b.append("orders")
 if t["ledger377_receipts"]!=377 or t["outside_ledger_receipts"]!=2: b.append("ledger")
 if t["gates"]!=10 or not t["upstream_match"]: b.append("gates-upstream")
 if t["true_receipts"] or t["counted"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 if sc["full379_counted"]["counted"]!=379 or sc["full379_counted"]["complete_orders"]!=92: b.append("full")
 if sc["full379_counted"]["closed"]!=0 or sc["full379_counted"]["next_batch_unlocked"]!=0: b.append("unlock")
 if sc["ledger377_only"]["counted"]!=377 or sc["ledger377_only"]["complete_orders"]!=90: b.append("ledger377")
 if sc["receipt_before_dispatch"]["counted"]!=0: b.append("before")
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--dispatch","--register","--close","--accept","--supply","--capture","--lake","--show-card")):
  print("拒绝：只读本地不派发不销账"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义派单回执全链前置包（未发送）\n\n92单预期回执379封=台账377+首单/关闭核台账外2封，真派发0真回执0已销账0下批解锁0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
