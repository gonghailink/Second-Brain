"""管理员超集骨架 SOCK-16: 管理员=公共用户全部功能+管理面, 同界面同流程无后门, 无会员门.
UI最后统一贴, 只调接口不改核心."""
# 功能注册表单一真相(缺口3): 与生产 src/lib/feature-registry-core.ts
# FEATURE_REGISTRY 同表镜像, 新公共功能只在此登记一处,
# can_use/superset_check/面板三处同读, 漏登记即倒挂温床.
FEATURE_REGISTRY=[
    {"name":"chart_basic","public":True,"advanced":False},
    {"name":"brain_navigate","public":True,"advanced":False},
    {"name":"document_creation","public":True,"advanced":False},
    {"name":"design_creation","public":True,"advanced":False},
    {"name":"image_creation","public":True,"advanced":False},
    {"name":"dev_assistant","public":True,"advanced":False},
    {"name":"matrix_social","public":True,"advanced":True,"column":"matrix-social"},
    {"name":"data_sale","public":True,"advanced":True,"column":"data-sale"},
    {"name":"byo_key_ai","public":True,"advanced":True},
    {"name":"platform_compute","public":True,"advanced":True},
    {"name":"advanced_charts","public":True,"advanced":True},
    {"name":"storage_expanded","public":True,"advanced":True},
    {"name":"virtual_shop","public":True,"advanced":True},
    {"name":"virtual_ads","public":True,"advanced":True},
    {"name":"iot_connect","public":True,"advanced":True},
    {"name":"data_interface","public":True,"advanced":True},
    {"name":"task_center","public":True,"advanced":True},
    {"name":"document_creation_advanced","public":True,"advanced":True},
    {"name":"marketing_copy","public":True,"advanced":True},
    {"name":"business_assistant","public":True,"advanced":True},
    {"name":"design_creation_advanced","public":True,"advanced":True},
    {"name":"image_creation_advanced","public":True,"advanced":True},
    {"name":"ai_customer_service","public":True,"advanced":True},
    {"name":"content_review","public":True,"advanced":True},
    {"name":"dev_assistant_advanced","public":True,"advanced":True},
    {"name":"health_center","public":True,"advanced":True},
    {"name":"learning_center","public":True,"advanced":True},
    {"name":"finance_center","public":True,"advanced":True},
    {"name":"theme_skins","public":True,"advanced":True},
]
class AdminSuperset:
    def __init__(self,registry=None):
        self.features={}  # name -> {"public":bool,"advanced":bool}
        self.audit=[]
        for e in (FEATURE_REGISTRY if registry is None else registry):
            self.register_feature(e["name"],public=e["public"],advanced=e["advanced"],column=e.get("column"))
    def register_feature(self,name,public=True,advanced=False,column=None):
        self.features[name]={"public":public,"advanced":advanced,"column":column}
        return {"ok":True,"feature":name}
    def can_use(self,actor,feature,entitled=False):
        """唯一权益入口: 管理员与公共用户同路走此口, 管理员无会员门全通."""
        f=self.features.get(feature)
        if f is None: return {"ok":False,"reason":"unknown_feature"}
        if actor=="admin": return {"ok":True,"via":"admin_superset_same_path"}
        if not f["public"]: return {"ok":False,"reason":"not_public"}
        if f["advanced"] and not entitled: return {"ok":False,"reason":"needs_entitlement"}
        return {"ok":True,"via":"public"}
    def superset_check(self,public_catalog=None,admin_reachable=None):
        """超集真查: 以外部公共功能目录为真相逐件对账, 缺一即功能倒挂.
        public_catalog: 公共面权威目录, 名字列表或 {name:{"advanced":bool}}.
        admin_reachable: 管理员界面实际可达功能集(可选, 面板探针回填).
        无外部目录时只能自查登记表, verified=False 不冒充已证超集
        (旧版只查自家登记表+管理员恒通, missing 恒空, 是假查)."""
        if public_catalog is None:
            catalog={n:dict(f) for n,f in self.features.items() if f["public"]}
            verified=False
        else:
            if isinstance(public_catalog,dict):
                catalog={n:(dict(v) if isinstance(v,dict) else {}) for n,v in public_catalog.items()}
            else:
                catalog={}
                for item in public_catalog:
                    if isinstance(item,dict) and "name" in item:
                        catalog[item["name"]]={"advanced":bool(item.get("advanced",False))}
                    elif isinstance(item,str):
                        catalog[item]={}
                    else:
                        return {"ok":False,"reason":"invalid_catalog","verified":False,
                                "public_total":0,"missing":[],"unregistered":[],
                                "not_public":[],"unreachable":[],"drift_extra":[]}
            verified=True
        reachable=None if admin_reachable is None else set(admin_reachable)
        unregistered=[];not_public=[];unreachable=[]
        for name in catalog:
            f=self.features.get(name)
            if f is None:
                unregistered.append(name);continue
            if not f["public"]:
                not_public.append(name);continue
            # 管理员无会员门: 高级功能 entitled=False 也须可达
            if not self.can_use("admin",name,entitled=False)["ok"]:
                unreachable.append(name);continue
            if reachable is not None and name not in reachable:
                unreachable.append(name)
        missing=sorted(set(unregistered+not_public+unreachable))
        drift=sorted(n for n,f in self.features.items()
                     if f["public"] and n not in catalog) if verified else []
        return {"ok":not missing,"verified":verified,
                "public_total":len(catalog),"missing":missing,
                "unregistered":sorted(unregistered),
                "not_public":sorted(not_public),
                "unreachable":sorted(unreachable),
                "drift_extra":drift}
    def admin_action(self,actor,action,target):
        if actor!="admin": return {"ok":False,"reason":"admin_only"}
        if action not in ("audit","close_feature","set_quota","review"): return {"ok":False,"reason":"unknown_action"}
        self.audit.append({"action":action,"target":target})
        return {"ok":True,"action":action,"target":target}
    def audit_log(self): return list(self.audit)
