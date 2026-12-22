"""线图栏目骨架 SOCK-05母体基础+SOCK-06用户自添加 (2026-12-19定版).
接口/功能/权限齐, UI最后统一贴只调接口. 只查看分析不交易托管.
"""
CHART_TYPES = ["line","bar","ring","scatter","heatmap","candlestick",
               "bazi_radar","sankey","map_heat","network","calendar_heat","funnel"]
# 形状推荐: 数据形状 -> 推荐图
RECOMMEND = {"time_series":"line","category":"bar","share":"ring",
             "correlation":"scatter","matrix":"heatmap","ohlc":"candlestick",
             "dimensions":"bazi_radar","flow":"sankey","geo":"map_heat",
             "relations":"network","daily":"calendar_heat","conversion":"funnel"}
COLORS = {"green","yellow","red"}  # 八维判定色必带

class ChartSkeleton:
    def __init__(self):
        self.sources = {}   # id -> dict(kind, owner, key_ref)
        self.prefs = {}     # user -> chart_type 服务端偏好记忆
        self.audit = []
    def add_source(self, actor, sid, kind, key_ref=None):
        # kind: mother(母体基础,平台) / user(用户自添加,钥匙只登记key_ref不存值不进总线)
        if kind not in ("mother","user"): return self._deny(actor,"bad_kind")
        if kind=="mother" and actor.get("circle")!="platform": return self._deny(actor,"mother_platform_only")
        if kind=="user" and not key_ref: return self._deny(actor,"user_key_ref_required")
        self.sources[sid]={"kind":kind,"owner":actor["id"],"key_ref":key_ref}
        self.audit.append(("add_source",actor["id"],sid)); return {"ok":True,"sid":sid}
    def render(self, actor, sid, shape, series, color, freshness, chart=None):
        # 权限: mother基础免费; user自添加仅本人(管理员超集同路); 只查看
        src=self.sources.get(sid)
        if not src: return self._deny(actor,"no_source")
        if src["kind"]=="user" and src["owner"]!=actor["id"] and not actor.get("admin"):
            return self._deny(actor,"not_owner")
        if color not in COLORS: return self._deny(actor,"bazi_color_required")
        if not freshness: return self._deny(actor,"freshness_required")
        if not series: return self._deny(actor,"empty_series")
        chart = chart or self.prefs.get(actor["id"]) or RECOMMEND.get(shape)
        if chart not in CHART_TYPES: return self._deny(actor,"bad_chart")
        self.audit.append(("render",actor["id"],sid,chart))
        return {"ok":True,"chart":chart,"color":color,"freshness":freshness,
                "points":len(series),"mode":"view_only"}
    def set_pref(self, actor, chart):
        if chart not in CHART_TYPES: return self._deny(actor,"bad_chart")
        self.prefs[actor["id"]]=chart; return {"ok":True,"pref":chart}
    def trade(self, actor, *a):  # 红线: 不碰交易托管
        return self._deny(actor,"view_only_no_trading")
    def _deny(self, actor, why):
        self.audit.append(("deny",actor.get("id"),why)); return {"ok":False,"why":why}
