from junshi import JunshiSkeleton
def sig(c,f="fresh"): return {"source":"registry","freshness":f,"color":c}
def expect(fn,exc):
    try: fn()
    except exc: return
    raise AssertionError("should raise "+exc.__name__)
j=JunshiSkeleton()
expect(lambda:j.assess("public","nation","X",[sig("green")]),PermissionError)
expect(lambda:j.assess("team","mars","X",[sig("green")]),ValueError)
expect(lambda:j.assess("team","nation","",[sig("green")]),ValueError)
assert j.assess("team","nation","X",[])["verdict"]=="待补"
expect(lambda:j.assess("team","nation","X",[{"color":"green"}]),ValueError)
expect(lambda:j.assess("team","nation","X",[{"source":"s","freshness":"fresh"}]),ValueError)
assert j.assess("admin","personal","某人",[sig("green"),sig("green"),sig("red")])["verdict"]=="过"
assert j.assess("team","listed","某司",[sig("red"),sig("red"),sig("green")])["verdict"]=="不过"
assert j.assess("team","company","某司",[sig("green","stale")])["verdict"]=="待补"
assert len(j.audit_log())==4
print("9/9 pass")
