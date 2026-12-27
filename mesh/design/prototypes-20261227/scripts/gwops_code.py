#!/usr/bin/env python3
"""gw 系统操作八面本地影子代码（S2 liudi-gwops-code-s2-1227）。

照 gw-ops-20261227.md：敲席/派单/实物/清单/质量/手脚/在场/审计。
本地影子：只判定记账，不敲人、不派生产单、不驱动对方系统、不碰生产/凭证。
gw 只拉线验票发任务收状态；权限开关归会员系统默认关；保留域停门口等掌舵人。
阈值全走 config 不写死；开关非严格 True fail-closed；密钥形状入参整单拒。
sellable=0 charging=false true_number_flipped=false
"""
import hashlib, json, re, sys

RETAINED = {"money","credential","physical","deletion","external_commitment",
            "production_cutover","first_charge","licence","first_install","first_grab"}
SECRET_RE = re.compile(r"(sk-[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN|password\s*[:=]\s*\S+)", re.I)
FIVE = ("situation","cause","suggestion","artifact","next_step")
VAGUE = ("动了","两线滚动","已补两线","交付自动续","努力工作中","在跑","滚动中")

DEFAULT_CFG = {
    "enabled": True, "shadow": True,
    "silence_s": 600, "bad_reply_n": 3, "short_chars": 40,
    "baseline_ratio": 0.35, "lease_s": 600, "presence_fresh_s": 600,
    "max_payload_keys": 12, "hands_default": "off",
}

def _cfg(cfg):
    c = dict(DEFAULT_CFG); 
    if cfg: c.update(cfg)
    return c

def _secret(obj):
    return bool(SECRET_RE.search(json.dumps(obj, ensure_ascii=False, default=str)))

def _gate(req, cfg):
    if cfg.get("enabled") is not True: return "disabled_fail_closed"
    if not isinstance(req, dict): return "bad_request"
    if _secret(req): return "secret_material_rejected"
    if req.get("sellable") not in (None, 0, False): return "sellable_claim_rejected"
    if req.get("admin") is True and req.get("via") != "membership": return "self_admin_rejected"
    return None

def _retained(req):
    dom = req.get("domain") or req.get("retained_domain")
    return dom if dom in RETAINED else None

# 1 敲席
def knock(req, cfg=None):
    c=_cfg(cfg); e=_gate(req,c)
    if e: return {"ok":False,"face":"ops.knock","reason":e}
    if str(req.get("last_body","")).startswith("【回执"): 
        return {"ok":True,"face":"ops.knock","action":"none","reason":"ack_loop_filtered"}
    silence = req.get("silence_s",0); bad = req.get("bad_reply_streak",0)
    hard = req.get("hard_node_missed") is True
    trigger = silence >= c["silence_s"] or bad >= c["bad_reply_n"] or hard
    if not trigger:
        return {"ok":True,"face":"ops.knock","action":"none","shadow":c["shadow"]}
    if req.get("knocked_already") is True:
        return {"ok":True,"face":"ops.knock","action":"substitute_takeover","shadow":c["shadow"],
                "reason":"still_silent_after_one_knock","ledger":True}
    letter = req.get("knock_letter") or {}
    missing=[k for k in FIVE if not str(letter.get(k,"")).strip()]
    if missing:
        return {"ok":False,"face":"ops.knock","reason":"knock_letter_missing_five","missing":missing}
    if not letter.get("checklist_sha256"):
        return {"ok":False,"face":"ops.knock","reason":"knock_missing_checklist_hash"}
    return {"ok":True,"face":"ops.knock","action":"knock_once","shadow":c["shadow"],
            "send":False if c["shadow"] else True,"ledger":True,"single_queue":True}

# 2 派单
def dispatch(req, cfg=None, leases=None):
    c=_cfg(cfg); e=_gate(req,c)
    if e: return {"ok":False,"face":"ops.dispatch","reason":e}
    if req.get("channel") != "entry":
        return {"ok":False,"face":"ops.dispatch","reason":"bypass_entry_rejected"}
    r=_retained(req)
    if r: return {"ok":True,"face":"ops.dispatch","action":"stop_for_james","domain":r}
    if not (req.get("drawing_line") or req.get("true_number_cell")):
        if req.get("local_preparation") is not True:
            return {"ok":False,"face":"ops.dispatch","reason":"no_drawing_line_or_true_cell"}
        if req.get("claims_progress") is True:
            return {"ok":False,"face":"ops.dispatch","reason":"local_prep_claims_progress"}
    code=req.get("code"); slot=req.get("slot")
    if not code or not slot: return {"ok":False,"face":"ops.dispatch","reason":"missing_code_slot"}
    leases = leases or {}
    cur = leases.get(code)
    if cur and cur.get("slot") != slot and not cur.get("expired"):
        return {"ok":False,"face":"ops.dispatch","reason":"lease_conflict","holder":cur.get("slot")}
    if req.get("slot_busy") is True:
        return {"ok":True,"face":"ops.dispatch","action":"waiting_sign","reason":"slot_busy_no_fill"}
    return {"ok":True,"face":"ops.dispatch","action":"lease_granted","code":code,"slot":slot,
            "lease_s":c["lease_s"],"ack_taken_separate":True,"shadow":c["shadow"]}

# 3 实物回读
def artifact_verify(req, cfg=None):
    c=_cfg(cfg); e=_gate(req,c)
    if e: return {"ok":False,"face":"ops.artifact.verify","reason":e}
    items=req.get("items")
    if not isinstance(items,list) or not items:
        return {"ok":False,"face":"ops.artifact.verify","reason":"claim_without_artifact","batch_returned":True}
    if req.get("acceptor") and req.get("acceptor")==req.get("deliverer"):
        return {"ok":False,"face":"ops.artifact.verify","reason":"self_accept_rejected"}
    for it in items:
        p=str(it.get("path",""))
        if ".." in p or p.startswith("/") and "/workspace/" not in p or not p:
            return {"ok":False,"face":"ops.artifact.verify","reason":"path_escape","batch_returned":True}
        if it.get("evidence_type") not in ("runnable","readback","true_number"):
            return {"ok":False,"face":"ops.artifact.verify","reason":"bad_evidence_type","batch_returned":True}
        content=it.get("content")
        if content is not None:
            b=content.encode() if isinstance(content,str) else bytes(content)
            if len(b)!=it.get("bytes") or hashlib.sha256(b).hexdigest()!=it.get("sha256"):
                return {"ok":False,"face":"ops.artifact.verify","reason":"hash_bytes_mismatch","batch_returned":True}
        elif not it.get("sha256") or not isinstance(it.get("bytes"),int):
            return {"ok":False,"face":"ops.artifact.verify","reason":"missing_hash_bytes","batch_returned":True}
    return {"ok":True,"face":"ops.artifact.verify","action":"verified","count":len(items),"shadow":c["shadow"]}

# 4 清单进度
def checklist(req, cfg=None):
    c=_cfg(cfg); e=_gate(req,c)
    if e: return {"ok":False,"face":"ops.checklist","reason":e}
    if req.get("action")=="readback_receipt":
        if req.get("bytes")!=req.get("expected_bytes") or req.get("sha256")!=req.get("expected_sha256"):
            return {"ok":False,"face":"ops.checklist","reason":"checklist_not_aligned"}
        return {"ok":True,"face":"ops.checklist","action":"aligned_ledgered"}
    if "progress_pct" in req:
        return {"ok":False,"face":"ops.checklist","reason":"self_claimed_progress_rejected"}
    total=req.get("registered",0); acc=req.get("accepted",0)
    if not isinstance(total,int) or not isinstance(acc,int) or acc>total or total<0:
        return {"ok":False,"face":"ops.checklist","reason":"bad_progress_counts"}
    pct = round(acc/total,4) if total else 0
    return {"ok":True,"face":"ops.checklist","progress_derived":pct,
            "wake_order":["checklist","repo_head","artifacts","start"],"shadow":c["shadow"]}

# 5 质量闸
def quality(req, cfg=None):
    c=_cfg(cfg); e=_gate(req,c)
    if e: return {"ok":False,"face":"ops.quality","reason":e}
    body=str(req.get("body","")); fields=req.get("fields") or {}
    missing=[k for k in FIVE if not str(fields.get(k,"")).strip()]
    # 纯文本五标签也认
    labels={"situation":"情况","cause":"原因","suggestion":"建议","artifact":"实物","next_step":"下一件"}
    missing=[k for k in missing if labels[k] not in body]
    reasons=[]
    if missing: reasons.append("missing_five:"+",".join(missing))
    if len(body.strip()) < c["short_chars"] and missing: reasons.append("absolute_short")
    base=req.get("baseline_median_chars")
    if base and len(body) < base*c["baseline_ratio"]: reasons.append("relative_short_degraded")
    hist=req.get("recent_lengths") or []
    if len(hist)>=3 and all(x < c["short_chars"] for x in hist[-3:]): reasons.append("sequence_short_degraded")
    if any(v in body for v in VAGUE) and missing: reasons.append("vague_no_explain")
    if re.search(r"交付|完成|闭环",body) and not (fields.get("artifact") or "实物" in body):
        reasons.append("claim_without_artifact")
    if req.get("demo_version") is True: reasons.append("demo_rejected_latest_only")
    if req.get("price_hardcoded") is True: reasons.append("price_hardcoded_deviation")
    if req.get("membership_address_exposed") is True: reasons.append("address_exposed_deviation")
    return {"ok":not reasons,"face":"ops.quality","reasons":reasons,"shadow":c["shadow"],
            "intercept":False if c["shadow"] else bool(reasons)}

# 6 手脚配对
def hands(req, cfg=None):
    c=_cfg(cfg); e=_gate(req,c)
    if e: return {"ok":False,"face":"ops.hands","reason":e}
    if req.get("switch") != "on" or req.get("membership_switch") != "on":
        return {"ok":False,"face":"ops.hands","reason":"default_off_fail_closed"}
    if req.get("paired") is not True or not req.get("device_id"):
        return {"ok":False,"face":"ops.hands","reason":"unpaired_rejected"}
    if req.get("emergency_stop") is True:
        return {"ok":True,"face":"ops.hands","action":"frozen_emergency_stop"}
    level=req.get("level","observe")
    if level not in ("observe","guide","act"):
        return {"ok":False,"face":"ops.hands","reason":"bad_level"}
    r=_retained(req)
    if r: return {"ok":True,"face":"ops.hands","action":"stop_for_james","domain":r}
    if level=="act" and req.get("per_action_authorized") is not True:
        return {"ok":False,"face":"ops.hands","reason":"act_needs_per_action_auth","unauthorized_drive":0}
    if req.get("frame_leaves_local") is True and level=="observe":
        return {"ok":False,"face":"ops.hands","reason":"frame_must_stay_local"}
    if req.get("peer_silent") is True and level=="act" and req.get("peer_or_james_auth") is not True:
        return {"ok":False,"face":"ops.hands","reason":"dropout_observe_only_no_drive"}
    return {"ok":True,"face":"ops.hands","action":level,"audit":True,"shadow":c["shadow"],
            "drive":False if c["shadow"] else level=="act"}

# 7 在场
def presence(req, cfg=None):
    c=_cfg(cfg); e=_gate(req,c)
    if e: return {"ok":False,"face":"ops.presence","reason":e}
    payload=req.get("payload") or {}
    if len(payload) > c["max_payload_keys"]:
        return {"ok":False,"face":"ops.presence","reason":"payload_over_fields_rejected"}
    age=req.get("age_s",10**9)
    fresh = age <= c["presence_fresh_s"]
    return {"ok":True,"face":"ops.presence","fresh":fresh,"age_s":age,
            "recovery_evidence":False,"note":"presence_not_recovery",
            "lease_expired_sweep": age>c["lease_s"],"shadow":c["shadow"]}

# 8 审计登记册
def _entry_hash(entry, prev):
    raw=json.dumps({k:entry[k] for k in sorted(entry) if k!="hash"},ensure_ascii=False,sort_keys=True)
    return hashlib.sha256((prev+raw).encode()).hexdigest()

def audit(req, cfg=None):
    c=_cfg(cfg); e=_gate(req,c)
    if e: return {"ok":False,"face":"ops.audit","reason":e}
    chain=req.get("chain") or []
    prev="0"*64; order={"registered":0,"started":1,"delivered":2,"accepted":3}
    last={}
    for i,en in enumerate(chain):
        if en.get("seq")!=i or en.get("prev")!=prev:
            return {"ok":False,"face":"ops.audit","reason":"chain_break","at":i}
        if _entry_hash(en,prev)!=en.get("hash"):
            return {"ok":False,"face":"ops.audit","reason":"tamper_detected","at":i}
        st=en.get("state"); code=en.get("code")
        if st in order and code in last and order[st] < last[code]:
            return {"ok":False,"face":"ops.audit","reason":"illegal_transition","at":i}
        if st in order: last[code]=order[st]
        prev=en["hash"]
    if req.get("fork") is True:
        return {"ok":True,"face":"ops.audit","action":"report_conflict_no_overwrite","head":prev}
    return {"ok":True,"face":"ops.audit","action":"chain_verified","head":prev,"entries":len(chain),
            "daily_three":["token","artifact","lines"],"shadow":c["shadow"]}

FACES={"ops.knock":knock,"ops.dispatch":dispatch,"ops.artifact.verify":artifact_verify,
       "ops.checklist":checklist,"ops.quality":quality,"ops.hands":hands,
       "ops.presence":presence,"ops.audit":audit}

def route(face, req, cfg=None, **kw):
    fn=FACES.get(face)
    if not fn: return {"ok":False,"reason":"unknown_face_no_direct_connect"}
    return fn(req,cfg,**kw) if face=="ops.dispatch" else fn(req,cfg)

def make_chain(specs):
    prev="0"*64; out=[]
    for i,(code,state) in enumerate(specs):
        en={"seq":i,"code":code,"state":state,"prev":prev}
        en["hash"]=_entry_hash(en,prev); prev=en["hash"]; out.append(en)
    return out

def selftest():
    checks=[]
    def ck(name,cond): checks.append((name,bool(cond)))
    letter={k:"x" for k in FIVE}; letter["checklist_sha256"]="a"*64
    ck("knock_silence", knock({"silence_s":700,"knock_letter":letter})["action"]=="knock_once")
    ck("knock_ack_filtered", knock({"silence_s":9999,"last_body":"【回执·哨兵】"})["action"]=="none")
    ck("knock_substitute", knock({"silence_s":700,"knocked_already":True})["action"]=="substitute_takeover")
    ck("dispatch_entry", dispatch({"channel":"entry","code":"c1","slot":"S2","drawing_line":"L1"})["ok"])
    ck("dispatch_bypass", not dispatch({"channel":"dm","code":"c1","slot":"S2","drawing_line":"L"})["ok"])
    ck("dispatch_retained", dispatch({"channel":"entry","code":"c","slot":"S1","domain":"money","drawing_line":"L"})["action"]=="stop_for_james")
    ck("dispatch_lease_conflict", not dispatch({"channel":"entry","code":"c1","slot":"S3","drawing_line":"L"},
        leases={"c1":{"slot":"S2"}})["ok"])
    content="hello"; it={"path":"workspace/x.py","bytes":5,"sha256":hashlib.sha256(b"hello").hexdigest(),
                         "evidence_type":"runnable","content":content}
    ck("artifact_ok", artifact_verify({"items":[it],"deliverer":"a","acceptor":"b"})["ok"])
    ck("artifact_tamper_batch", artifact_verify({"items":[dict(it,bytes=9)],"deliverer":"a","acceptor":"b"})["batch_returned"])
    ck("artifact_self_accept", not artifact_verify({"items":[it],"deliverer":"a","acceptor":"a"})["ok"])
    ck("checklist_receipt", checklist({"action":"readback_receipt","bytes":10,"expected_bytes":10,
        "sha256":"h","expected_sha256":"h"})["ok"])
    ck("checklist_progress_derived", checklist({"registered":4,"accepted":1})["progress_derived"]==0.25)
    ck("checklist_self_pct_reject", not checklist({"registered":4,"accepted":1,"progress_pct":99})["ok"])
    good={k:"说明情况原因建议实物下一件带真数" for k in FIVE}
    ck("quality_good", quality({"body":"情况：x 原因：y 建议：z 实物：p 下一件：q 带真数说明","fields":good})["ok"])
    ck("quality_short_degraded", not quality({"body":"动了两线滚动","fields":{}})["ok"])
    ck("quality_demo_reject", not quality({"body":"情况原因建议实物下一件","fields":good,"demo_version":True})["ok"])
    ck("hands_default_off", not hands({"paired":True,"device_id":"d1"})["ok"])
    ck("hands_observe", hands({"switch":"on","membership_switch":"on","paired":True,"device_id":"d1","level":"observe"})["ok"])
    ck("hands_act_needs_auth", not hands({"switch":"on","membership_switch":"on","paired":True,"device_id":"d1","level":"act"})["ok"])
    ck("hands_retained_stop", hands({"switch":"on","membership_switch":"on","paired":True,"device_id":"d1",
        "level":"act","per_action_authorized":True,"domain":"deletion"})["action"]=="stop_for_james")
    ck("presence_not_recovery", presence({"age_s":10,"payload":{"seat":"liudi"}})["recovery_evidence"] is False)
    ck("presence_stale_sweep", presence({"age_s":99999,"payload":{}})["lease_expired_sweep"])
    chain=make_chain([("c1","registered"),("c1","started"),("c1","delivered"),("c1","accepted")])
    ck("audit_chain_ok", audit({"chain":chain})["ok"])
    bad=[dict(x) for x in chain]; bad[1]["state"]="accepted"
    ck("audit_tamper", not audit({"chain":bad})["ok"])
    ck("secret_rejected", not knock({"silence_s":700,"knock_letter":letter,"note":"sk-"+"a"*20})["ok"])
    ck("disabled_fail_closed", not knock({"silence_s":700,"knock_letter":letter},{"enabled":False})["ok"])
    ck("cfg_threshold_flip", knock({"silence_s":700,"knock_letter":letter},{"silence_s":10000})["action"]=="none")
    ck("unknown_face", not route("ops.direct",{})["ok"])
    failed=[n for n,ok in checks if not ok]
    print(json.dumps({"pass":len(checks)-len(failed),"fail":len(failed),"failed":failed,
        "faces":list(FACES),"shadow":True,"sellable":0,"charging":False,
        "true_number_flipped":False,"production_touched":False},ensure_ascii=False))
    return 0 if not failed else 1

def evolve():
    letter={k:"x" for k in FIVE}; letter["checklist_sha256"]="a"*64
    attacks=[
        ("knock_no_letter", knock({"silence_s":9999})["ok"] is False),
        ("dispatch_local_claim", dispatch({"channel":"entry","code":"c","slot":"S1","local_preparation":True,"claims_progress":True})["ok"] is False),
        ("artifact_no_items", artifact_verify({"items":[]})["ok"] is False),
        ("checklist_mismatch", checklist({"action":"readback_receipt","bytes":1,"expected_bytes":2,"sha256":"a","expected_sha256":"a"})["ok"] is False),
        ("quality_claim_no_artifact", quality({"body":"交付完成闭环了情况原因建议下一件","fields":{"situation":"s","cause":"c","suggestion":"g","next_step":"n"}})["ok"] is False),
        ("hands_unpaired", hands({"switch":"on","membership_switch":"on","level":"observe"})["ok"] is False),
        ("hands_frame_leak", hands({"switch":"on","membership_switch":"on","paired":True,"device_id":"d","level":"observe","frame_leaves_local":True})["ok"] is False),
        ("presence_over_payload", presence({"age_s":1,"payload":{str(i):i for i in range(20)}})["ok"] is False),
        ("audit_fork_no_overwrite", audit({"chain":make_chain([("c","registered")]),"fork":True})["action"]=="report_conflict_no_overwrite"),
        ("self_admin", dispatch({"channel":"entry","code":"c","slot":"S1","drawing_line":"L","admin":True})["ok"] is False),
    ]
    leaked=[n for n,blocked in attacks if not blocked]
    print(json.dumps({"attacks":len(attacks),"leaked":leaked,"sealed":not leaked},ensure_ascii=False))
    return 0 if not leaked else 1

if __name__=="__main__":
    if "--evolve" in sys.argv: sys.exit(evolve())
    sys.exit(selftest())
