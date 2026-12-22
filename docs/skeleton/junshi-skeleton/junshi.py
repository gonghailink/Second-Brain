"""军师双势骨架：四层研判接口/功能/权限，UI 后贴，未部署。
军师不卖只卖数据（2026-12-21）；内部研判，数据经总线供给（本骨架只收供给面数据，不直连）。"""
LAYERS={"personal":"判官","company":"经营","listed":"资金链","nation":"八维"}
COLORS={"green","yellow","red"}

class JunshiSkeleton:
    def __init__(self):
        self.audit=[]
    def assess(self, actor, layer, subject, signals):
        # 权限：团队内部/管理员同路；公共用户不卖军师，拒绝
        if actor not in ("team","admin"):
            raise PermissionError("军师不卖：公共面拒绝，只卖数据")
        if layer not in LAYERS:
            raise ValueError("未知层："+str(layer))
        if not subject:
            raise ValueError("主体为空")
        if not signals:
            verdict="待补"
            out={"layer":layer,"engine":LAYERS[layer],"subject":subject,"verdict":verdict,"color":"yellow","signals":0}
            self.audit.append(out); return out
        for s in signals:
            if not s.get("source") or "freshness" not in s:
                raise ValueError("信号须带来源+新鲜度，无标签按幻觉")
            if s.get("color") not in COLORS:
                raise ValueError("信号须带八维判定色")
        reds=sum(1 for s in signals if s["color"]=="red")
        greens=sum(1 for s in signals if s["color"]=="green")
        stale=sum(1 for s in signals if s["freshness"]=="stale")
        if stale==len(signals):
            verdict,color="待补","yellow"
        elif reds>greens:
            verdict,color="不过","red"
        elif greens>reds:
            verdict,color="过","green"
        else:
            verdict,color="待补","yellow"
        out={"layer":layer,"engine":LAYERS[layer],"subject":subject,"verdict":verdict,"color":color,"signals":len(signals),"red":reds,"green":greens,"stale":stale}
        self.audit.append(out); return out
    def audit_log(self):
        return list(self.audit)
