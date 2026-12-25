import pathlib, hashlib, json, sys
root=pathlib.Path(__file__).resolve().parent.parent
checks=[]
def ck(name,cond): checks.append((name,bool(cond)))
pages=list((root/"wiki/derived22").glob("*.md"))
ck("derived22 pages 23 inc index",len(pages)==23)
for c in ["concepts","entities","sources","comparisons","queries"]:
    p=root/f"wiki/{c}/index.md"; ck(f"{c} filled",p.exists() and p.stat().st_size>100)
man=json.loads((root/"_meta/manifest.json").read_text())
ck("manifest sources>=30",man["source_count"]>=30)
ck("grid22=22",man["grid22_count"]==22)
stale=0
for s in man["sources"]:
    p=pathlib.Path(s["path"])
    if not p.exists() or hashlib.sha256(p.read_bytes()).hexdigest()!=s["sha256"]: stale+=1
ck("stale 0",stale==0)
ck("log four items",all(k in (root/"wiki/log.md").read_text() for k in ["谁","做到哪","实物","卡点"]))
ck("hot pointers", "index" in (root/"wiki/hot.md").read_text())
orphan=[p.name for p in pages if p.name!="index.md" and "[[index]]" not in p.read_text()]
ck("orphan 0",len(orphan)==0)
for n,ok in checks: print(("PASS" if ok else "FAIL"),n)
print(f"{sum(ok for _,ok in checks)}/{len(checks)} VERIFY {'ALL PASS' if all(ok for _,ok in checks) else 'FAIL'} stale={stale} orphan={len(orphan)}")
sys.exit(0 if all(ok for _,ok in checks) else 1)
