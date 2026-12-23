"""生态接口一 v0 — MCP+API 双协议插座 / 目录卡 / 调用闸（本地样机）。

口径（2026-12-18/19 定版）：只接接口、不托管不审计用户产品进母体；
三圈 平台/厂商/用户；总线永不外露，接口是唯一门；钥匙只存指纹、值拒绝；
只读面先行，写面须 confirm 档；关闭即断连留痕、数据恢复须重新授权；
管理员亲用同路、不看他人原始数据。未部署、未接生产总线。
"""
import hashlib, json, re, time

CIRCLES={"platform","vendor","user"}
PROTOCOLS={"mcp","api"}
SCOPES={"read","search","cite","write_confirm"}
READ_SCOPES={"read","search","cite"}
SECRET_KEY=re.compile(r"(secret|token|password|api[_-]?key|private|credential)",re.I)
FP=re.compile(r"^sha256:[0-9a-f]{16,64}$")
CAP=re.compile(r"^[a-z][a-z0-9_-]*(\.[a-z][a-z0-9_-]*)+$")

class EcoError(Exception): pass

def _scan_secret(obj,path=""):
    if isinstance(obj,dict):
        for k,v in obj.items():
            if SECRET_KEY.search(str(k)) and k!="key_fingerprint":
                raise EcoError(f"secret_field_rejected:{path}{k}")
            _scan_secret(v,path+str(k)+".")
    elif isinstance(obj,(list,tuple)):
        for i,v in enumerate(obj): _scan_secret(v,f"{path}{i}.")

class EcosystemInterface:
    def __init__(self,rate_per_min=60,fail_threshold=3,cooldown_s=60,clock=None):
        self.nodes={}; self.audit=[]; self._last="GENESIS"
        self.rate=rate_per_min; self.fail_threshold=fail_threshold
        self.cooldown=cooldown_s; self.clock=clock or time.time
        self._hits={}; self._fails={}; self._open_until={}
        self.platform_open=False  # 平台总开关默认关

    def _log(self,event,actor,node_id,detail=""):
        rec={"ts":self.clock(),"event":event,"actor":actor,"node":node_id,"detail":detail,"prev":self._last}
        rec["hash"]=hashlib.sha256(json.dumps(rec,sort_keys=True).encode()).hexdigest()
        self._last=rec["hash"]; self.audit.append(rec); return rec

    def verify_audit(self):
        prev="GENESIS"
        for r in self.audit:
            if r["prev"]!=prev: return False
            body={k:v for k,v in r.items() if k!="hash"}
            if hashlib.sha256(json.dumps(body,sort_keys=True).encode()).hexdigest()!=r["hash"]: return False
            prev=r["hash"]
        return True

    def set_platform(self,actor,open_):
        if actor.get("circle")!="platform": raise EcoError("platform_circle_only")
        self.platform_open=bool(open_); self._log("platform_open" if open_ else "platform_kill",actor["id"],"*")

    def register(self,card):
        """目录卡登记：清单校验过才入册，状态 pending，须三圈齐开才可调用。"""
        _scan_secret(card)
        for f in ("node_id","owner","circle","protocols","capabilities","key_fingerprint"):
            if not card.get(f): raise EcoError(f"missing:{f}")
        if card["circle"] not in CIRCLES: raise EcoError("bad_circle")
        protos=set(card["protocols"])
        if not protos or not protos<=PROTOCOLS: raise EcoError("bad_protocols")
        if not FP.match(card["key_fingerprint"]): raise EcoError("key_value_rejected_fingerprint_only")
        if card["node_id"] in self.nodes: raise EcoError("duplicate_node")
        caps={}
        for c in card["capabilities"]:
            name=c.get("name","")
            if not CAP.match(name): raise EcoError(f"bad_capability:{name}")
            scopes=set(c.get("scopes") or [])
            if not scopes or not scopes<=SCOPES: raise EcoError(f"bad_scopes:{name}")
            if not c.get("input_schema") or not c.get("output_schema"):
                raise EcoError(f"schema_required:{name}")
            caps[name]={"scopes":scopes,"protocol":c.get("protocol") or sorted(protos)[0]}
            if caps[name]["protocol"] not in protos: raise EcoError(f"protocol_not_declared:{name}")
        node={"node_id":card["node_id"],"owner":card["owner"],"circle":card["circle"],
              "protocols":protos,"capabilities":caps,"key_fingerprint":card["key_fingerprint"],
              "vendor_approved":card["circle"]!="vendor","user_optin":set(),
              "state":"pending","freshness_ts":None,"data_kept":True}
        self.nodes[card["node_id"]]=node
        self._log("register",card["owner"],card["node_id"],card["circle"])
        return self.catalogue_card(card["node_id"])

    def catalogue_card(self,node_id):
        n=self._node(node_id)
        return {"node_id":n["node_id"],"owner":n["owner"],"circle":n["circle"],
                "protocols":sorted(n["protocols"]),"state":n["state"],
                "capabilities":{k:sorted(v["scopes"]) for k,v in n["capabilities"].items()},
                "freshness_ts":n["freshness_ts"],"bus_exposed":False}

    def _node(self,node_id):
        if node_id not in self.nodes: raise EcoError("unknown_node")
        return self.nodes[node_id]

    def approve_vendor(self,actor,node_id,ok=True):
        if actor.get("circle")!="platform": raise EcoError("platform_circle_only")
        n=self._node(node_id); n["vendor_approved"]=bool(ok)
        n["state"]="active" if ok else "rejected"
        self._log("vendor_approve" if ok else "vendor_reject",actor["id"],node_id)

    def activate(self,actor,node_id):
        n=self._node(node_id)
        if actor["id"]!=n["owner"] and actor.get("circle")!="platform": raise EcoError("owner_only")
        if n["circle"]=="vendor" and not n["vendor_approved"]: raise EcoError("vendor_not_approved")
        n["state"]="active"; self._log("activate",actor["id"],node_id)

    def user_optin(self,user_id,node_id,on=True):
        n=self._node(node_id)
        (n["user_optin"].add if on else n["user_optin"].discard)(user_id)
        self._log("user_optin" if on else "user_optout",user_id,node_id)

    def close(self,actor,node_id):
        """关闭即断连留痕，数据保留；恢复须重新授权（optin 清空）。"""
        n=self._node(node_id)
        if actor["id"]!=n["owner"] and actor.get("circle")!="platform": raise EcoError("owner_or_platform")
        n["state"]="closed"; n["user_optin"]=set(); n["data_kept"]=True
        self._log("close",actor["id"],node_id,"data_kept")

    def exit(self,actor,node_id,data_returned=False,delete_proof=False):
        n=self._node(node_id)
        if actor["id"]!=n["owner"]: raise EcoError("owner_only")
        if not (data_returned and delete_proof): raise EcoError("exit_requires_return_and_delete_proof")
        n["state"]="exited"; n["user_optin"]=set()
        self._log("exit",actor["id"],node_id)

    def health(self,node_id,ok,ts=None):
        n=self._node(node_id); n["freshness_ts"]=ts if ts is not None else self.clock()
        if ok: self._fails[node_id]=0
        self._log("health_ok" if ok else "health_fail","system",node_id)

    def is_stale(self,node_id,max_age_s=3600):
        n=self._node(node_id)
        return n["freshness_ts"] is None or (self.clock()-n["freshness_ts"])>max_age_s

    def call(self,caller,node_id,capability,scope,confirmed=False):
        """调用闸：逐闸判定，任一不过即拒并留痕。返回判定面 dict。"""
        def deny(reason):
            self._log("call_deny",caller["id"],node_id,f"{capability}:{reason}")
            return {"ok":False,"reason":reason,"node":node_id,"capability":capability}
        if node_id not in self.nodes: return deny("unknown_node")
        n=self.nodes[node_id]
        if not self.platform_open: return deny("platform_closed")
        if n["state"]!="active": return deny(f"node_{n['state']}")
        if n["circle"]=="vendor" and not n["vendor_approved"]: return deny("vendor_not_approved")
        # 用户圈/厂商节点须调用者本人 optin；管理员同路不豁免、不看他人
        if caller["id"]!=n["owner"] and caller["id"] not in n["user_optin"]:
            return deny("no_user_optin")
        cap=n["capabilities"].get(capability)
        if cap is None: return deny("unknown_capability")
        if scope not in cap["scopes"]: return deny("scope_not_granted")
        if scope not in READ_SCOPES and not confirmed: return deny("write_requires_confirm")
        now=self.clock()
        if self._open_until.get(node_id,0)>now: return deny("circuit_open")
        key=(caller["id"],node_id); hits=[t for t in self._hits.get(key,[]) if now-t<60]
        if len(hits)>=self.rate:
            self._hits[key]=hits; return deny("rate_limited")
        hits.append(now); self._hits[key]=hits
        self._log("call_ok",caller["id"],node_id,f"{capability}:{scope}")
        return {"ok":True,"node":node_id,"capability":capability,"scope":scope,
                "protocol":cap["protocol"],"stale":self.is_stale(node_id),
                "freshness_ts":n["freshness_ts"]}

    def record_result(self,node_id,ok):
        if ok: self._fails[node_id]=0; return
        self._fails[node_id]=self._fails.get(node_id,0)+1
        if self._fails[node_id]>=self.fail_threshold:
            self._open_until[node_id]=self.clock()+self.cooldown
            self._log("circuit_open","system",node_id)
