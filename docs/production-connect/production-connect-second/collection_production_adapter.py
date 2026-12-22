"""生产接通二: collection骨架接注册表真数(只读, 不点火)."""
import json, sys, hashlib, pathlib
ROOT=pathlib.Path.home()/"workspace/brain-maintenance"
sys.path.insert(0,str(ROOT/"realwork-20261222/collection-skeleton"))
from collection import CollectionSkeleton
REG=ROOT/"batch485/registry-v5-switch/source-registry-v5.json"
def door_of(s):
    e=(s.get("entry") or "").lower()
    if "rss" in e or "feed" in e: return "rss"
    if "sitemap" in e: return "sitemap"
    if "mcp" in e: return "mcp"
    return "official_api"
def run(reg_path=REG):
    raw=pathlib.Path(reg_path).read_bytes()
    d=json.loads(raw)
    c=CollectionSkeleton(); actor={"id":"commander","role":"platform"}
    reg_ok=reg_fail=checked=0
    for s in d["sources"]:
        r=c.register_source(actor,s["id"],s.get("dataset") or s["id"],s.get("licence") or "unknown",door_of(s),s.get("frequency") or "unknown")
        if r["ok"]:
            reg_ok+=1
            licence_pass=bool(s.get("license_gate",{}).get("commercial_use") is True)
            if c.check_source(actor,s["id"],licence_pass)["ok"]: checked+=1
        else: reg_fail+=1
    cat=c.catalogue({"id":"public","role":"user"})["sources"]
    # 不点火实证: 无指挥官令采集必拒
    deny=c.collect(actor,d["sources"][0]["id"]) if d["sources"] else {}
    return {"registry_sha256":hashlib.sha256(raw).hexdigest(),"registry_bytes":len(raw),
      "counts_declared":d.get("counts"),"sources":len(d["sources"]),"edges":len(d["edges"]),
      "alchemy":len(d["alchemy_indicators"]),"registered_in_skeleton":reg_ok,"register_fail":reg_fail,
      "checked_in_skeleton":checked,"catalogue_public":len(cat),
      "sellable_flag_in_skeleton":sum(1 for x in cat if x["sellable"]),
      "ignition_without_order":deny,"audit_entries":len(c.audit)}
if __name__=="__main__":
    out=run(); print(json.dumps(out,ensure_ascii=False,indent=2))
    (pathlib.Path(__file__).parent/"live-result.json").write_text(json.dumps(out,ensure_ascii=False,indent=2))
