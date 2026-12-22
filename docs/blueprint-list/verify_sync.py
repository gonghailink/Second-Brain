import json,hashlib,pathlib,sys
base=pathlib.Path(__file__).parent
m=json.load(open(base/"sync-manifest.json"))
src=base.parent/"blueprint-list"
ok=True
for f in m["files"]:
 b=(src/f["name"]).read_bytes(); h=hashlib.sha256(b).hexdigest()
 good=(len(b)==f["bytes"] and h==f["sha256"]); ok=ok and good
 print(f["name"],len(b),h[:8],"OK" if good else "DIFF")
bp=json.load(open(src/"blueprint-list.json"))
assert len(bp["items"])==m["counts"]["items"]==20
assert len(m["liudi_items"])==9
assert len({i["id"] for i in bp["items"]})==20
print("items20 liudi9 half",m["counts"]["half"],"whole",m["counts"]["whole"])
print("ALL OK" if ok else "FAIL"); sys.exit(0 if ok else 1)
