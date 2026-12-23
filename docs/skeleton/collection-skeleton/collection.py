"""采集栏目骨架 SOCK-07 数据源注册表/阿拉丁 (registry 89源/30边/炼金7, checked89/89).
接口/功能/权限齐, UI最后统一贴只调接口. 注册表为唯一真相, 登记!=运行.
点火须指挥官令; D1写预算闸 70k预警/90k熔断; 许可未过不入可售池; 官方!=真, 必带来源/新鲜度/立场标签.
钥匙走gw总线不直连不另开; 模型串连<=3跳.
"""
ROLES={"platform","admin","team"}
WRITE_WARN=70000; WRITE_STOP=90000
class CollectionSkeleton:
    def __init__(self):
        self.sources={}; self.runs=[]; self.audit=[]
    def _deny(self,actor,why):
        self.audit.append(("deny",actor.get("id"),why)); return {"ok":False,"why":why}
    def register_source(self,actor,source_id,name,licence,door,freshness_cadence,stance="official"):
        if actor.get("role") not in ROLES: return self._deny(actor,"platform_only_register")
        if not source_id or not name or not licence or not door: return self._deny(actor,"fields_required")
        if door not in ("official_api","mcp","rss","sitemap","open_data","archive","authorized_browser"):
            return self._deny(actor,"legitimate_door_only")
        if source_id in self.sources: return self._deny(actor,"duplicate_source")
        self.sources[source_id]={"name":name,"licence":licence,"door":door,"cadence":freshness_cadence,"stance":stance,"checked":False,"sellable":False,"last_run":None}
        self.audit.append(("register",actor["id"],source_id))
        return {"ok":True,"source_id":source_id,"registered":len(self.sources)}
    def check_source(self,actor,source_id,licence_pass):
        if actor.get("role") not in ROLES: return self._deny(actor,"platform_only_check")
        s=self.sources.get(source_id)
        if not s: return self._deny(actor,"unknown_source")
        s["checked"]=True; s["sellable"]=bool(licence_pass)
        self.audit.append(("check",actor["id"],source_id,bool(licence_pass)))
        return {"ok":True,"checked":sum(1 for v in self.sources.values() if v["checked"]),"total":len(self.sources)}
    def collect(self,actor,source_id,commander_order=False,d1_writes_today=0,model_hops=1):
        if actor.get("role") not in ROLES: return self._deny(actor,"platform_only_collect")
        s=self.sources.get(source_id)
        if not s: return self._deny(actor,"unknown_source")
        if not commander_order: return self._deny(actor,"no_ignition_without_order")
        if d1_writes_today>=WRITE_STOP: return self._deny(actor,"d1_write_fuse_90k")
        if model_hops>3: return self._deny(actor,"model_chain_over_3")
        warn=d1_writes_today>=WRITE_WARN
        run={"source_id":source_id,"via":"gw_bus","warn":warn,"tags":{"source":s["name"],"stance":s["stance"],"licence":s["licence"]}}
        self.runs.append(run); s["last_run"]=run
        self.audit.append(("collect",actor["id"],source_id))
        return {"ok":True,"run":run,"runs":len(self.runs)}
    def catalogue(self,actor):
        # 公共面只读目录卡: 名称/许可/新鲜度, 不露钥匙/内部路径
        return {"ok":True,"sources":[{"id":k,"name":v["name"],"licence":v["licence"],"checked":v["checked"],"sellable":v["sellable"]} for k,v in self.sources.items()]}
    def audit_log(self,actor):
        if actor.get("role") not in ROLES: return self._deny(actor,"audit_internal_only")
        return {"ok":True,"audit":list(self.audit)}
