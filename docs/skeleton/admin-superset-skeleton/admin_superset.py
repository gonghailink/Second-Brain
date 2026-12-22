"""管理员超集骨架 SOCK-16: 管理员=公共用户全部功能+管理面, 同界面同流程无后门, 无会员门.
UI最后统一贴, 只调接口不改核心."""
class AdminSuperset:
    def __init__(self):
        self.features={}  # name -> {"public":bool,"advanced":bool}
        self.audit=[]
    def register_feature(self,name,public=True,advanced=False):
        self.features[name]={"public":public,"advanced":advanced}
        return {"ok":True,"feature":name}
    def can_use(self,actor,feature,entitled=False):
        """唯一权益入口: 管理员与公共用户同路走此口, 管理员无会员门全通."""
        f=self.features.get(feature)
        if f is None: return {"ok":False,"reason":"unknown_feature"}
        if actor=="admin": return {"ok":True,"via":"admin_superset_same_path"}
        if not f["public"]: return {"ok":False,"reason":"not_public"}
        if f["advanced"] and not entitled: return {"ok":False,"reason":"needs_entitlement"}
        return {"ok":True,"via":"public"}
    def superset_check(self):
        """超集检查: 公共功能逐件验管理员可达, 缺一即功能倒挂."""
        missing=[n for n,f in self.features.items() if f["public"] and not self.can_use("admin",n)["ok"]]
        return {"ok":not missing,"public_total":sum(1 for f in self.features.values() if f["public"]),"missing":missing}
    def admin_action(self,actor,action,target):
        if actor!="admin": return {"ok":False,"reason":"admin_only"}
        if action not in ("audit","close_feature","set_quota","review"): return {"ok":False,"reason":"unknown_action"}
        self.audit.append({"action":action,"target":target})
        return {"ok":True,"action":action,"target":target}
    def audit_log(self): return list(self.audit)
