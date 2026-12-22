from collection import CollectionSkeleton
P={"id":"cmd","role":"platform"}; U={"id":"u1","role":"user"}
c=CollectionSkeleton(); n=0
def ok(cond):
    global n; assert cond; n+=1
ok(c.register_source(U,"s1","WB","CC-BY","official_api","daily")["ok"]==False)
ok(c.register_source(P,"s1","WB","CC-BY","official_api","daily")["ok"])
ok(c.register_source(P,"s1","dup","x","rss","daily")["ok"]==False)
ok(c.register_source(P,"s2","bad","x","scrape_wall","daily")["ok"]==False)
ok(c.collect(P,"s1")["why"]=="no_ignition_without_order")
ok(c.collect(P,"s1",commander_order=True,d1_writes_today=90000)["ok"]==False)
ok(c.collect(P,"s1",commander_order=True,model_hops=4)["ok"]==False)
r=c.collect(P,"s1",commander_order=True,d1_writes_today=71000); ok(r["ok"] and r["run"]["warn"] and r["run"]["via"]=="gw_bus")
ok(c.check_source(P,"s1",True)["checked"]==1)
cat=c.catalogue(U); ok(cat["sources"][0]["sellable"] and "door" not in cat["sources"][0])
ok(c.audit_log(U)["ok"]==False)
ok(len(c.audit_log(P)["audit"])>=8)
print(f"{n}/{n} PASS")
