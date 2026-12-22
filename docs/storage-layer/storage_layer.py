"""Storage layer skeleton: one store one job, truth unique.
D1=index lifeline, R2=small hot body, KV=auth index, TiDB=rebuildable copy,
Telegram=encrypted cold shards, GitHub=code/shelf. Local half-branch only."""
STORES={"d1":"index","r2":"hot_body","kv":"auth_index","tidb":"copy_analysis","telegram":"cold_shards","github":"code_shelf"}
TRUTH={"index":"d1","hot_body":"r2","auth_index":"kv","code_shelf":"github"}
D1_WRITE_WARN=70000; D1_WRITE_STOP=90000; D1_WRITE_LIMIT=100000
class Deny(Exception): pass
class StorageLayer:
    def __init__(self): self.objects={}; self.audit=[]; self.d1_writes_today=0
    def route(self,kind):
        if kind not in TRUTH: raise Deny("NO_TRUTH_STORE")
        return TRUTH[kind]
    def put(self,actor,kind,key,owner=None,encrypted=False,per_event=False):
        store=self.route(kind)
        if per_event and store=="d1": raise Deny("PER_EVENT_D1_FORBIDDEN")
        if store=="d1":
            if self.d1_writes_today>=D1_WRITE_STOP: raise Deny("D1_WRITE_STOP")
            self.d1_writes_today+=1
        if kind=="hot_body" and not owner: raise Deny("OWNER_REQUIRED")
        rec={"store":store,"kind":kind,"key":key,"owner":owner,"encrypted":encrypted}
        self.objects[(store,key)]=rec; self.audit.append(("put",actor,store,key)); return rec
    def get(self,actor,kind,key,owner=None,admin=False):
        store=self.route(kind); rec=self.objects.get((store,key))
        if not rec: raise Deny("NOT_FOUND")
        if rec["owner"] and rec["owner"]!=owner: raise Deny("OWNER_ISOLATION")  # admin too: no raw others
        return rec
    def copy_to_tidb(self,actor,kind,key):
        # rebuildable copy only, never truth, never lifeline
        rec=self.get(actor,kind,key,owner=self.objects[(self.route(kind),key)]["owner"])
        return {"store":"tidb","source_store":rec["store"],"key":key,"truth":False}
    def cold_shard(self,actor,key,encrypted):
        if not encrypted: raise Deny("MUST_ENCRYPT")
        return {"store":"telegram","key":key,"encrypted":True}
    def delete(self,actor,kind,key,helmsman=False):
        if not helmsman: raise Deny("RESERVED_HELMSMAN_ONLY")
        store=self.route(kind); self.objects.pop((store,key),None); return True
    def d1_status(self):
        return {"writes":self.d1_writes_today,"warn":self.d1_writes_today>=D1_WRITE_WARN,"stop":self.d1_writes_today>=D1_WRITE_STOP,"limit":D1_WRITE_LIMIT}
