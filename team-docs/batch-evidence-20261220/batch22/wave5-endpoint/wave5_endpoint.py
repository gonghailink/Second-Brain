"""Wave5 endpoint absorption prototype (F-121/F-124/F-129 + endpoint-lang v0).
Forms: TWA is primary cockpit form; desktop shells are observe-only (备查, do not follow);
edge compute (Jetson-like) registers as compute node, team builds no hardware.
Brain judges, hands execute, irreversible stops for confirmation. Bus never exposed:
nodes only see unified envelope v1; user keys stay user-layer (fingerprint refs only).
"""
FORMS={"twa","phone","pc","home_device","robot","vendor_ai","model","desktop_shell","edge_compute"}
OBSERVE_ONLY={"desktop_shell"}  # F-121/F-124:备查不跟桌面壳
class EndpointError(ValueError): pass

class Registry:
    def __init__(self):
        self.nodes={}; self.executed={}; self.estopped=False; self.audit=[]
    def register(self,node_id,form,capabilities,key_ref=None):
        if form not in FORMS: raise EndpointError("unknown form")
        if key_ref and ("sk-" in key_ref or len(key_ref)>64): raise EndpointError("key value rejected, fingerprint ref only")
        caps={}
        for c in capabilities:
            if c["kind"] not in ("sense","actuate","compute","store"): raise EndpointError("bad kind")
            caps[c["cap_id"]]=dict(c)
        self.nodes[node_id]={"form":form,"caps":caps,"revoked":False,"consent":{}}
        self.audit.append(("register",node_id,form))
        return {"node_id":node_id,"form":form,"observe_only":form in OBSERVE_ONLY,
                "primary_cockpit":form=="twa"}
    def grant_consent(self,node_id,scope):
        # F-126 form: read-only, ask first, user picks scope
        self._node(node_id)["consent"][scope]="read_only"
    def _node(self,node_id):
        n=self.nodes.get(node_id)
        if not n or n["revoked"]: raise EndpointError("unregistered or revoked node")
        return n
    def revoke(self,node_id):
        self._node(node_id)["revoked"]=True; self.audit.append(("revoke",node_id))
    def estop(self):
        self.estopped=True; self.audit.append(("estop",))
        return {"result":"estopped","nodes":list(self.nodes)}
    def state(self,node_id,cap_id,value,unit=None):
        n=self._node(node_id); cap=n["caps"].get(cap_id)
        if not cap: raise EndpointError("undeclared capability")
        if cap["kind"]!="sense": raise EndpointError("state only for sense")
        if cap.get("sensitive") and n["consent"].get(cap_id)!="read_only":
            raise EndpointError("sensitive sense needs read-only consent first")
        return {"v":1,"type":"state","from":node_id,"cap_id":cap_id,
                "payload":{"value":value,"unit":unit or cap.get("unit"),"quality":"ok"}}
    def command(self,node_id,cap_id,args=None,idem_key=None,confirm_token=None):
        if self.estopped: return {"result":"rejected","detail":"estop active"}
        if idem_key and idem_key in self.executed: return dict(self.executed[idem_key])
        n=self._node(node_id)
        if n["form"] in OBSERVE_ONLY:
            ack={"result":"rejected","detail":"desktop shell observe-only, use TWA"}
        else:
            cap=n["caps"].get(cap_id)
            if not cap: raise EndpointError("undeclared capability")
            if cap["kind"]=="sense": raise EndpointError("cannot command sense")
            if (not cap.get("reversible",True) or cap.get("risk")=="high") and not confirm_token:
                ack={"result":"rejected","detail":"irreversible/high-risk needs confirm_token"}
            else:
                ack={"result":"done","node_id":node_id,"cap_id":cap_id,"args":args or {}}
                self.audit.append(("command",node_id,cap_id))
        if idem_key: self.executed[idem_key]=dict(ack)
        return ack
