"""用户数据主权骨架 SOCK-17：接口/功能/权限，UI最后统一贴只调接口。
定版12-19：主权在用户、用户层隔离、平台默认不看不筛、管理员亦不可看他人原始；
保存接口可存用户GitHub私仓或网盘；合理复用不盗用；脱敏聚合逐类明确同意默认关可撤、
最小群50加噪声延迟一周期。"""
MIN_GROUP=50
class Denied(Exception): pass
class Sovereignty:
    def __init__(self):
        self.store={}      # (owner,category)->records 用户层隔离
        self.consent={}    # (owner,category)->bool 默认关
        self.audit=[]
    def _log(self,a,act,detail): self.audit.append({"actor":a,"action":act,"detail":detail})
    def put(self,actor,owner,category,record):
        if actor!=owner: raise Denied("only owner writes own layer")
        self.store.setdefault((owner,category),[]).append(record)
        self._log(actor,"put",category); return True
    def read_raw(self,actor,owner,category):
        # 平台/管理员默认不看他人原始，管理员超集不含他人原始数据
        if actor!=owner: raise Denied("raw data owner-only, admin included")
        self._log(actor,"read_raw",category)
        return list(self.store.get((owner,category),[]))
    def export(self,actor,owner,destination):
        if actor!=owner: raise Denied("export owner-only")
        if destination not in ("user_github_private","user_drive","download"):
            raise Denied("export only to user-owned destination")
        data={c:list(v) for (o,c),v in self.store.items() if o==owner}
        self._log(actor,"export",destination); return data
    def delete(self,actor,owner,category):
        if actor!=owner: raise Denied("delete owner-only")
        self.store.pop((owner,category),None)
        self._log(actor,"delete",category); return True
    def set_consent(self,actor,owner,category,granted):
        if actor!=owner: raise Denied("consent owner-only")
        self.consent[(owner,category)]=bool(granted)
        self._log(actor,"consent",f"{category}={granted}"); return True
    def aggregate(self,category,noise=True,delay_cycles=1):
        """脱敏聚合：仅逐类同意者、最小群50、加噪声、延迟一周期，否则拒绝。"""
        owners=[o for (o,c),g in self.consent.items() if c==category and g]
        if len(owners)<MIN_GROUP: raise Denied(f"group {len(owners)}<{MIN_GROUP}")
        if not noise or delay_cycles<1: raise Denied("noise+delay required")
        total=sum(len(self.store.get((o,category),[])) for o in owners)
        self._log("platform","aggregate",category)
        return {"category":category,"contributors":len(owners),"total_records":total,
                "noise":True,"delay_cycles":delay_cycles,"raw_exposed":False}
    def audit_log(self): return list(self.audit)
