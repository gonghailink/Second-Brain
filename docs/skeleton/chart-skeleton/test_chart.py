from chart import ChartSkeleton, CHART_TYPES
c=ChartSkeleton()
plat={"id":"p1","circle":"platform"}; u1={"id":"u1"}; u2={"id":"u2"}; adm={"id":"a1","admin":True}
assert len(CHART_TYPES)==12
assert c.add_source(u1,"m1","mother")["ok"] is False          # 母体源平台专属
assert c.add_source(plat,"m1","mother")["ok"]
assert c.add_source(u1,"s1","user")["ok"] is False            # 自添加须key_ref
assert c.add_source(u1,"s1","user",key_ref="vault://u1/k")["ok"]
r=c.render(u2,"m1","time_series",[1,2,3],"green","2026-12-22T14:00")
assert r["ok"] and r["chart"]=="line" and r["mode"]=="view_only"  # 基础免费+形状推荐
assert c.render(u2,"s1","time_series",[1],"green","t")["ok"] is False  # 他人自添加源拦
assert c.render(adm,"s1","ohlc",[1],"yellow","t")["chart"]=="candlestick"  # 管理员超集
assert c.render(u1,"m1","category",[1],None,"t")["ok"] is False   # 八维色必带
assert c.render(u1,"m1","category",[1],"red",None)["ok"] is False # 新鲜度必带
assert c.set_pref(u1,"heatmap")["ok"]
assert c.render(u1,"m1","time_series",[1],"green","t")["chart"]=="heatmap"  # 偏好记忆
assert c.render(u1,"m1","time_series",[1],"green","t",chart="bar")["chart"]=="bar"  # 任意切换
assert c.trade(u1,"buy")["ok"] is False                        # 不交易托管
print("12/12 pass")
