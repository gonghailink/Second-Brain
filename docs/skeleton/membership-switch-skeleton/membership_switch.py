"""会员/开关骨架 SOCK-15: 开关即会员接口. 骨架先行, UI后贴, 未部署未接支付.
定版依据: 基础免费/高级付费开关; 管理员无会员门全功能超集同路;
单项+套餐双模式接口预留用户选择; 算力双轨开关(BYO Key/平台算力);
定价档位后定(2026-12-21令不查腾讯不定价), 金额一律None, 收费施工保留域.
"""
from dataclasses import dataclass, field

BASIC="basic"; ADVANCED="advanced"
# 功能->档位注册表(骨架插座面, UI统一渲染此表)
FEATURES={
 "mother_chart":BASIC,        # 母体基础线图免费
 "brain_articles":BASIC,
 "user_chart_source":ADVANCED, # 用户自添加线图
 "matrix_social":ADVANCED,     # 矩阵社交默认关高级开
 "byo_key_ai":ADVANCED,        # 算力轨一: 自带Key
 "platform_compute":ADVANCED,  # 算力轨二: 平台算力卖Token
 "data_agent_resell":ADVANCED, # 数据售卖代理开关
}
# 平台总开关(平台圈握): 默认高级功能关, 基础开; 算力双轨各一开关
PLATFORM_SWITCHES={f:(t==BASIC) for f,t in FEATURES.items()}
PRICE=None  # 定价未定, 禁止骨架内写金额

@dataclass
class Entitlement:
    user:str; kind:str  # single|package
    features:frozenset; expires_at:float|None=None; revoked:bool=False
    price:object=None   # 恒None: 未接支付不冒充收费

@dataclass
class Membership:
    switches:dict=field(default_factory=lambda:dict(PLATFORM_SWITCHES))
    entitlements:list=field(default_factory=list)
    audit:list=field(default_factory=list)
    def _log(self,event,**kw): self.audit.append({"event":event,**kw})
    def set_switch(self,actor_role,feature,on):
        if actor_role!="platform": return False,"only_platform_circle_controls_switch"
        if feature not in FEATURES: return False,"unknown_feature"
        self.switches[feature]=bool(on); self._log("switch",feature=feature,on=bool(on))
        return True,"ok"
    def grant(self,user,kind,features,payment_verified=False,expires_at=None):
        # 收费保留域: 无支付核实不得发放付费权益(骨架期一律拦, 防冒充开通)
        if kind not in ("single","package"): return False,"bad_kind"
        if not payment_verified: return False,"payment_reserved_not_connected"
        feats=frozenset(features)
        if not feats<=set(FEATURES): return False,"unknown_feature"
        if kind=="single" and len(feats)!=1: return False,"single_must_be_one"
        e=Entitlement(user,kind,feats,expires_at)
        self.entitlements.append(e); self._log("grant",user=user,kind=kind,features=sorted(feats))
        return True,e
    def revoke(self,user,kind=None):
        n=0
        for e in self.entitlements:
            if e.user==user and not e.revoked and (kind is None or e.kind==kind):
                e.revoked=True; n+=1
        self._log("revoke",user=user,count=n); return n  # 关权益数据保留, 只关开关面
    def can_use(self,user,role,feature,now=0.0):
        if feature not in FEATURES: return False,"unknown_feature"
        if role=="admin": return True,"admin_superset_no_membership_gate"  # 超集同路
        if not self.switches.get(feature,False): return False,"switch_off"
        if FEATURES[feature]==BASIC: return True,"basic_free"
        for e in self.entitlements:
            if e.user==user and not e.revoked and feature in e.features:
                if e.expires_at is not None and now>=e.expires_at: continue
                return True,f"entitlement_{e.kind}"
        return False,"advanced_requires_entitlement"
