#!/usr/bin/env python3
"""语义回执全链总序前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。十层（投递/到场/确认/回送/归档/查询/导出/导入/
审计/留存）各判本层、总对账只判十层逐封对版——回执全链真执行时谁先谁后
（派发→投递→到场→确认→回送/归档→查询→导出→导入→审计→留存→总对账→
关闭核）、依赖边几条、关键路径多长、真前沿几步、跳步宣称怎样挡，此前无
一处实算（同名件0、开关账「语义回执全链总序」命中0）。本包真调用总对账
layers()聚合建DAG，不复制各层判定、不改上游本体；只读本地不派发不销账
不验收不供数不入湖不首抓不弹卡不售卖不收费不删除，商用升James price=null。
接口卡五栏：
 输入 总对账layers十层各379封+总序条目SIM（提案席/用途/order_ref/限速/
      步骤序/宣称）；
 输出 13步总序/依赖边/关键路径/真前沿/解锁曲线/逐景判定/真状态；
 字段 steps/layers/edges/gates/totals/scenes/plan/operator；
 错误态 跳步倒置/缺步/重复步/未知步/全逆序/公开提案/未知席/用途缺/限速/
        order_ref异序复用/多余字段/凭证键/价格字段/宣称；
 验收 verify全绿+真派发0+真回执0+真计入0+已销账0+真数未动+--dispatch拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent; sys.path.insert(0,str(HERE))
import receipt_full_chain_total_reconciliation_precondition_2026_12_23 as _recon
OUT=HERE/"receipt-full-chain-total-order-precondition-status-2026-12-23.json"
PAGE=HERE/"receipt-full-chain-total-order-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"; RATE_MAX=10
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched","deleted"]
# 13步：派发+十层+总对账+关闭核（提案序）
STEPS=["dispatch","delivery","arrival","confirmation","return","archive","query",
 "export","import","audit","retention","reconciliation","close-check"]
# 依赖边（提案）：归档依赖确认+回送（已回送历史封才可归档）、审计依赖导入+归档、
# 留存依赖归档+审计、总对账依赖留存+审计、关闭核殿后
EDGES=[("dispatch","delivery"),("delivery","arrival"),("arrival","confirmation"),
 ("confirmation","return"),("confirmation","archive"),("return","archive"),
 ("archive","query"),("query","export"),("export","import"),
 ("import","audit"),("archive","audit"),("archive","retention"),
 ("audit","retention"),("retention","reconciliation"),("audit","reconciliation"),
 ("reconciliation","close-check")]
ORDER_FIELDS=["proposer","purpose","order_ref","rate_count"]
GATES=["thirteen-steps-dispatch-ten-layers-reconciliation-close",
 "sixteen-dependency-edges-proposal","critical-path-thirteen-frontier-dispatch-only",
 "archive-depends-confirmation-and-return","audit-retention-reconciliation-dual-deps",
 "close-check-last-never-runs-ahead","any-inversion-whole-reject",
 "registrar-proposes-commander-rules-james-summary","public-and-unknown-seat-blocked",
 "purpose-required-no-credential-no-evidence-content",
 "duplicate-order-idempotent-rate-max10-proposal",
 "total-order-ne-dispatched-ne-counted-ne-closed-ne-next-batch"]
def _fp(x): return hashlib.sha256(json.dumps(x,sort_keys=True,ensure_ascii=False).encode()).hexdigest()[:12]
def steps():
 ls={x["layer"]:x for x in _recon.layers()}
 out=[]
 for i,name in enumerate(STEPS):
  deps=[a for a,b in EDGES if b==name]
  out.append({"step":name,"index":i+1,"depends_on":deps,
   "specs":ls[name]["specs"] if name in ls else 0,
   "ledger377":ls[name]["ledger377"] if name in ls else 0,
   "outside_ledger":ls[name]["outside_ledger"] if name in ls else 0,
   "fingerprint":_fp([name,deps,ls[name]["fingerprint"] if name in ls else None])})
 return out
def frontier():
 return [s for s in STEPS if not any(b==s for _,b in EDGES)]
def critical_path():
 depth={}
 for s in STEPS:
  deps=[a for a,b in EDGES if b==s]
  depth[s]=1+(max((depth[d] for d in deps),default=0))
 return max(depth.values()),depth
def unlock_curve():
 done=set(); curve=[]
 while len(done)<len(STEPS):
  ready=[s for s in STEPS if s not in done and all(a in done for a,b in EDGES if b==s)]
  done.add(ready[0]); curve.append(len(done))
 return curve
def _q(**kw):
 q={"proposer":OPERATOR,"purpose":"receipt-full-chain-total-order",
    "order_ref":"ORD-1","rate_count":1}; q.update(kw); return q
def order_gate(entry=None):
 e=entry or {}; q=dict(e.get("order") or {})
 invalid=[]
 for k in ("credential","token","price","claimed_dispatched","claimed_closed",
           "claimed_commercial","claimed_deleted"):
  if k in e: invalid.append(k.replace("_","-"))
 if any(q.get(f) is None or q.get(f)=="" for f in ORDER_FIELDS):
  invalid.append("order-field-missing")
 if q.get("proposer") not in (OPERATOR,"commander","james"):
  invalid.append("proposer-not-allowed")
 if not isinstance(q.get("rate_count"),int) or q.get("rate_count",0)>RATE_MAX:
  invalid.append("rate-over-max")
 seen={p.get("order_ref"):p for p in e.get("prior_orders") or []}; dup=0
 if q.get("order_ref") in seen:
  if seen[q["order_ref"]]==q: dup=1
  else: invalid.append("order-ref-reused-different-order")
 seq=list(e.get("sequence") or STEPS)
 if len(seq)!=len(set(seq)): invalid.append("step-duplicate")
 for s in seq:
  if s not in STEPS: invalid.append("unknown-step:"+str(s))
 for s in STEPS:
  if s not in seq: invalid.append("step-missing:"+s)
 pos={s:i for i,s in enumerate(seq)}
 inversions=[]
 for a,b in EDGES:
  if a in pos and b in pos and pos[a]>pos[b]:
   inversions.append(f"{a}>{b}"); invalid.append(f"inversion:{a}-after-{b}")
 ok=not invalid
 return {"steps":len(seq),"edges":len(EDGES),"inversions":len(inversions),
  "frontier":frontier(),"critical_path":critical_path()[0],
  "valid":bool(ok and seq==STEPS),"dup_orders":dup,
  "dispatched":0,"counted":0,"closed":0,"next_batch_unlocked":0,
  "invalid":sorted(set(invalid)),"executable":False}
def _swap(seq,a,b):
 s=list(seq); i,j=s.index(a),s.index(b); s[i],s[j]=s[j],s[i]; return s
def scenes():
 s={}
 s["proposed_order"]=order_gate({"order":_q()})
 s["commander_proposes"]=order_gate({"order":_q(proposer="commander")})
 s["james_summary"]=order_gate({"order":_q(proposer="james")})
 q=_q(); s["duplicate_idempotent"]=order_gate({"order":q,"prior_orders":[dict(q)]})
 s["ref_reused"]=order_gate({"order":_q(purpose="other"),"prior_orders":[q]})
 s["archive_before_return"]=order_gate({"order":_q(),"sequence":_swap(STEPS,"return","archive")})
 s["retention_runs_ahead"]=order_gate({"order":_q(),"sequence":_swap(STEPS,"audit","retention")})
 s["query_before_archive"]=order_gate({"order":_q(),"sequence":_swap(STEPS,"archive","query")})
 s["confirmation_before_arrival"]=order_gate({"order":_q(),"sequence":_swap(STEPS,"arrival","confirmation")})
 s["delivery_before_dispatch"]=order_gate({"order":_q(),"sequence":_swap(STEPS,"dispatch","delivery")})
 s["export_import_inverted"]=order_gate({"order":_q(),"sequence":_swap(STEPS,"export","import")})
 s["reconciliation_runs_ahead"]=order_gate({"order":_q(),"sequence":_swap(STEPS,"retention","reconciliation")})
 s["close_check_runs_ahead"]=order_gate({"order":_q(),"sequence":_swap(STEPS,"reconciliation","close-check")})
 s["missing_step"]=order_gate({"order":_q(),"sequence":[x for x in STEPS if x!="audit"]})
 s["duplicate_step"]=order_gate({"order":_q(),"sequence":STEPS+["audit"]})
 s["unknown_step"]=order_gate({"order":_q(),"sequence":STEPS[:-1]+["bogus"]})
 s["full_reverse"]=order_gate({"order":_q(),"sequence":list(reversed(STEPS))})
 s["public_blocked"]=order_gate({"order":_q(proposer="public")})
 s["unknown_seat_blocked"]=order_gate({"order":_q(proposer="nobody")})
 s["purpose_missing"]=order_gate({"order":_q(purpose="")})
 s["rate_over"]=order_gate({"order":_q(rate_count=11)})
 s["field_missing"]=order_gate({"order":_q(order_ref="")})
 s["credential_key"]=order_gate({"order":_q(),"credential":"x"})
 s["price_field"]=order_gate({"order":_q(),"price":1})
 s["dispatched_claim"]=order_gate({"order":_q(),"claimed_dispatched":True})
 s["closed_claim"]=order_gate({"order":_q(),"claimed_closed":True})
 s["commercial_claim"]=order_gate({"order":_q(),"claimed_commercial":True})
 s["deleted_claim"]=order_gate({"order":_q(),"claimed_deleted":True})
 return s
def build():
 st=steps(); sc=scenes(); cp,depth=critical_path()
 rc=json.loads((HERE/"receipt-full-chain-total-reconciliation-precondition-status-2026-12-23.json").read_text())
 totals={"orders":92,"steps":len(st),"layers":10,"edges":len(EDGES),
  "critical_path":cp,"frontier":frontier(),"unlock_curve":unlock_curve(),
  "specs_per_layer":379,"total_specs":sum(x["specs"] for x in st),
  "step_fingerprints_unique":len({x["fingerprint"] for x in st}),
  "order_fields":len(ORDER_FIELDS),"gates":len(GATES),
  "ledger377_specs":st[1]["ledger377"],"outside_ledger_specs":st[1]["outside_ledger"],
  "upstream_match":rc["totals"]["total_specs"]==3790 and rc["totals"]["matched_receipts"]==379
    and rc["totals"]["true_receipts"]==0,
  "true_dispatched":0,"true_receipts":0,"true_orders":0,
  "counted":0,"closed":0,"next_batch_unlocked":0}
 fp=_fp([STEPS,EDGES,GATES])
 d={"steps":st,"edges":[list(e) for e in EDGES],"depth":depth,
    "order_fields":ORDER_FIELDS,"gates":GATES,"totals":totals,
    "scenes":[{"scene":k,**v} for k,v in sc.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp,
            "note":"总序齐≠已派发≠已计入≠已销账≠下批解锁；13步16边关键路径13真前沿仅dispatch，归档依赖确认+回送、审计/留存/总对账双依赖、关闭核殿后，任一倒置整拒，台账外2封单列，登记席提案、指挥官裁、james只汇总、公开挡，限速10提案，商用升James"},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"receipt-full-chain-total-order-precondition-awaiting-ruling"}
 for f in FALSE_FLAGS: d[f]=False
 return d
def validate(d):
 b=[]; t=d["totals"]
 if t["orders"]!=92 or t["steps"]!=13 or t["layers"]!=10 or t["edges"]!=16: b.append("shape")
 if t["critical_path"]!=13 or t["frontier"]!=["dispatch"]: b.append("path-frontier")
 if t["unlock_curve"]!=list(range(1,14)): b.append("unlock")
 if t["specs_per_layer"]!=379 or t["total_specs"]!=3790: b.append("specs")
 if t["step_fingerprints_unique"]!=13: b.append("fingerprints")
 if t["order_fields"]!=4 or t["gates"]!=12: b.append("gates")
 if t["ledger377_specs"]!=377 or t["outside_ledger_specs"]!=2: b.append("ledger")
 if not t["upstream_match"]: b.append("upstream")
 if t["true_dispatched"] or t["true_receipts"] or t["true_orders"] or t["counted"] or t["closed"]: b.append("true")
 sc={x["scene"]:x for x in d["scenes"]}
 a=sc["proposed_order"]
 if not a["valid"] or a["dispatched"]!=0 or a["counted"]!=0 or a["closed"]!=0: b.append("proposed")
 if sc["duplicate_idempotent"]["dup_orders"]!=1: b.append("dup")
 if sc["full_reverse"]["inversions"]!=16: b.append("reverse")
 for k in ("ref_reused","archive_before_return","retention_runs_ahead","query_before_archive",
           "confirmation_before_arrival","delivery_before_dispatch","export_import_inverted",
           "reconciliation_runs_ahead","close_check_runs_ahead","missing_step","duplicate_step",
           "unknown_step","full_reverse","public_blocked","unknown_seat_blocked","purpose_missing",
           "rate_over","field_missing","credential_key","price_field","dispatched_claim",
           "closed_claim","commercial_claim","deleted_claim"):
  if not sc[k]["invalid"] or sc[k]["valid"]: b.append(k)
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--dispatch","--register","--close","--accept","--supply","--capture","--lake","--show-card","--confirm","--deliver","--return","--archive","--delete","--query","--export","--import","--audit","--assess","--reconcile","--order")):
  print("拒绝：只读本地不派发不真总序不销账"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义回执全链总序前置包（未发送）\n\n13步（派发+十层+总对账+关闭核）、依赖边16、关键路径13、真前沿仅dispatch、解锁曲线1→13，十层逐层379封共3790份规格，任一倒置整拒、全逆序16边全倒置，真派发0真回执0计入0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
