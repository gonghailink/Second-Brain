#!/usr/bin/env python3
"""语义全链总序前置包（S2真缺口，2026-12-23）。
归件器官semantic+总线。实填总对账只覆564格、派发序只覆42批329单、
开卡总对账只覆24场48封、回执台账只覆377封——四面拼成一条全链时
谁先谁后、开卡登记插在哪批之前、关键路径多长、真前沿几步、跳步
宣称怎样挡，无一处实算（同名件0、开关账「语义全链总序」命中0）。
本包只读聚合四层status真数建统一DAG，不复制判定不改上游；只读本地
不派发不销账不验收不供数不入湖不首抓不登记不弹卡不售卖不收费，
商用/转售/定价/收款开通升James，price=null。
接口卡五栏：
 输入 full-chain/dispatch/card-precondition/receipt-ledger四层status；
 输出 92步总序图/依赖边/关键路径/真前沿/逐层解锁曲线/总序闸景；
 字段 steps/order/totals/frontier/curve/scenes/plan/breaches/operator；
 错误态 跳实填裁定/开卡登记未齐先派批/commercial抢跑/重复步/缺步/
        未知步/同信跨步/派发席=裁席/已派发已销账宣称/价格商用宣称；
 验收 verify全绿+真派发0+真回执0+已销账0+真数未动+--dispatch拒绝。
唯一操作人 liudi-s2，只读本地不自销账。
"""
import hashlib,json,sys
from pathlib import Path
HERE=Path(__file__).parent
OUT=HERE/"full-chain-total-order-precondition-status-2026-12-23.json"
PAGE=HERE/"full-chain-total-order-precondition-page-2026-12-23.md"
OPERATOR="liudi-s2"
TRUE_NUMBERS={"half":47,"clear":0,"card_ready":"0/47","coverage":"0/68","blind":"0/64","threshold":0.40,"winner":None}
FALSE_FLAGS=["capture_allowed","registered","in_lake","supplied","paid","executed","accepted","closed","sent","key_applied","card_shown","announced","script_written","dispatched"]
GROUPS=[("express8",8),("peritem8",8),("key4",4),("noexpress3",3),("unnamed11",11),("commercial13",13)]
LAYERS=["registration","capture","isolation","lake","supply","acceptance","close"]
CARD_LAYERS=["capture","isolation","lake","supply"]
def load(n): return json.loads((HERE/n).read_text())
def steps():
 out=[{"step":"fill-ruling","kind":"ruling","deps":[],"ruler":"commander",
       "note":"235提案格+469例外旗逐件裁/核，商用面升James"}]
 for g,n in GROUPS:
  for lay in CARD_LAYERS:
   for kind in ("script","announce"):
    out.append({"step":f"card-{kind}-{g}-{lay}","kind":f"card-{kind}",
                "deps":["fill-ruling"],"ruler":"commander","group":g,"layer":lay})
 for gi,(g,n) in enumerate(GROUPS):
  for li,lay in enumerate(LAYERS):
   deps=[]
   if li>0: deps.append(f"batch-{g}-{LAYERS[li-1]}")
   elif gi>0: deps.append(f"batch-{GROUPS[gi-1][0]}-registration")
   else: deps.append("fill-ruling")
   if lay in CARD_LAYERS:
    deps += [f"card-script-{g}-{lay}",f"card-announce-{g}-{lay}"]
   out.append({"step":f"batch-{g}-{lay}","kind":"batch","deps":deps,
               "ruler":"commander","group":g,"layer":lay,"sheets":n,
               "card_step":lay in CARD_LAYERS})
 out.append({"step":"ledger-close-check","kind":"close-check",
             "deps":[f"batch-{g}-close" for g,_ in GROUPS],"ruler":"commander",
             "note":"377封台账计满仍≠已销账，销账另走回执+开关账"})
 return out
def topo(ss):
 done,order=set(),[]
 while len(order)<len(ss):
  ready=[s for s in ss if s["step"] not in done and all(d in done for d in s["deps"])]
  if not ready: break
  ready.sort(key=lambda s:s["step"])
  for s in ready: done.add(s["step"]); order.append(s)
 return order
def gate(plan,claims=None):
 claims=claims or {}; ss={s["step"]:s for s in steps()}
 invalid=[]; seen=set(); pos={}
 for i,item in enumerate(plan):
  sid=item.get("step") if isinstance(item,dict) else item
  if sid in seen: invalid.append(f"duplicate-{sid}")
  seen.add(sid); pos[sid]=i
  if sid not in ss: invalid.append(f"unknown-{sid}"); continue
  if isinstance(item,dict):
   if item.get("dispatch_seat")=="commander": invalid.append(f"dispatch-is-ruler-{sid}")
   refs=item.get("letter_refs") or []
   if len(refs)!=len(set(refs)): invalid.append(f"same-letter-{sid}")
 missing=[s for s in ss if s not in seen]
 if missing: invalid.append(f"missing-{len(missing)}")
 if not invalid:
  for s in ss.values():
   for d in s["deps"]:
    if pos[d]>pos[s["step"]]: invalid.append(f"order-{s['step']}")
 for k in ("dispatched","closed","accepted","charging","price","commercial_authorized","executable","token","credential"):
  if claims.get(k): invalid.append(f"forbidden-{k}")
 return {"valid":not invalid,"invalid":sorted(set(invalid)),"dispatched":0,"closed":0,"executable":False}
def build():
 fc=load("full-chain-total-reconciliation-precondition-status-2026-12-23.json")
 dp=load("dispatch-construction-order-precondition-status-2026-12-23.json")
 ct=load("card-precondition-total-reconciliation-status-2026-12-23.json")
 rl=load("receipt-ledger-total-reconciliation-status-2026-12-23.json")
 ss=steps(); order=topo(ss); ids=[s["step"] for s in order]
 depth={}
 for s in order: depth[s["step"]]=1+max([depth[d] for d in s["deps"]],default=0)
 frontier=[s["step"] for s in ss if not s["deps"]]
 curve=[]; cum=0
 for dpt in range(1,max(depth.values())+1):
  layer=[s for s in order if depth[s["step"]]==dpt]; cum+=len(layer)
  curve.append({"depth":dpt,"steps":len(layer),"cum_steps":cum})
 def move_first(sid): return [sid]+[i for i in ids if i!=sid]
 scenes={
  "proposed_order":gate(ids),
  "skip_fill_ruling":gate(move_first("batch-express8-registration")),
  "batch_before_card_reg":gate(move_first("batch-express8-capture")),
  "commercial_first":gate(move_first("batch-commercial13-registration")),
  "close_check_first":gate(move_first("ledger-close-check")),
  "duplicate_step":gate(ids+[ids[0]]),
  "missing_step":gate(ids[:-1]),
  "unknown_step":gate(ids+["bogus-step"]),
  "same_letter":gate([{"step":ids[0],"letter_refs":["L1","L1"]}]+ids[1:]),
  "dispatch_is_ruler":gate([{"step":ids[0],"dispatch_seat":"commander"}]+ids[1:]),
  "dispatched_claim":gate(ids,{"dispatched":True}),
  "closed_claim":gate(ids,{"closed":True}),
  "price_claim":gate(ids,{"price":1}),
  "commercial_claim":gate(ids,{"commercial_authorized":True}),
 }
 totals={"steps":len(ss),"batches":42,"sheets":329,"card_sessions":24,
  "card_registration_steps":48,"required_receipts":377,
  "dependency_edges":sum(len(s["deps"]) for s in ss),
  "critical_path_steps":max(depth.values()),"frontier_steps":len(frontier),
  "fill_cells":fc["totals"]["fill_cells"],"proposal_cells_pending":fc["totals"]["proposal_cells_pending"],
  "exception_flags_unexamined":fc["totals"]["exception_flags_unexamined"],
  "dispatch_match":dp["totals"]["batches"]==42 and dp["totals"]["sheets"]==329,
  "card_match":ct["totals"]["sessions"]==24 and ct["totals"]["required_receipts"]==48,
  "ledger_match":rl["totals"]["required_total"]==377,
  "true_dispatched":0,"true_receipts":0,"completed_steps":0,"closed":0}
 fp=hashlib.sha256(json.dumps(ids).encode()).hexdigest()[:12]
 d={"steps":ss,"order":ids,"curve":curve,"totals":totals,
    "frontier":{"steps":frontier,"note":"真前沿仅实填裁定步；总序齐≠已派发"},
    "scenes":[{"scene":k,**v} for k,v in scenes.items()],
    "plan":{"decision":"reject-awaiting-commander-ruling","executable":False,"fingerprint":fp},
    "commercial_authorized":False,"charging":False,"true_numbers":TRUE_NUMBERS,
    "price":None,"ruling":None,"pending_unique_total":None,"operator":OPERATOR,
    "verdict":"full-chain-total-order-precondition-awaiting-ruling"}
 for f in FALSE_FLAGS: d[f]=False
 return d
def validate(d):
 b=[]; t=d["totals"]
 if t["steps"]!=92: b.append("steps")
 if t["dependency_edges"]!=144: b.append("edges")
 if t["critical_path_steps"]!=14: b.append("critical")
 if t["frontier_steps"]!=1 or d["frontier"]["steps"]!=["fill-ruling"]: b.append("frontier")
 if not(t["dispatch_match"] and t["card_match"] and t["ledger_match"]): b.append("upstream-match")
 if t["true_dispatched"] or t["true_receipts"] or t["completed_steps"] or t["closed"]: b.append("true")
 if d["curve"][-1]["cum_steps"]!=92: b.append("curve")
 if d["price"] is not None or d["plan"].get("executable"): b.append("price-exec")
 if any(d[f] for f in FALSE_FLAGS): b.append("flags")
 if d["true_numbers"]!=TRUE_NUMBERS: b.append("true-numbers")
 return b
if __name__=="__main__":
 if any(a in sys.argv for a in ("--dispatch","--close","--accept","--supply","--register","--capture","--lake","--show-card")):
  print("拒绝：只读本地不派发不销账"); sys.exit(2)
 d=build(); assert not validate(d),validate(d)
 if "--write" in sys.argv:
  OUT.write_text(json.dumps(d,ensure_ascii=False,indent=1)+"\n")
  PAGE.write_text("# 语义全链总序前置包（未发送）\n\n92步=实填裁定1+开卡登记48+派发42批+台账关闭核1，依赖边144、关键路径14步、真前沿1步（实填裁定），必需回执377封在册0，真派发0已销账0，price=null。待指挥官验收不自销账。\n")
 print(json.dumps(d["totals"],ensure_ascii=False))
