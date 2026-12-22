"""生产接通四: data-sale骨架接许可池17分片真文件(只读核验, 不上传不开卖)."""
import json, sys, hashlib, pathlib, datetime
ROOT=pathlib.Path.home()/"workspace/brain-maintenance"
sys.path.insert(0,str(ROOT/"realwork-20261222/data-sale-skeleton"))
import data_sale_skeleton as ds
def run():
    pool=ds.load_pool()
    cat=ds.catalogue("public")
    checked=sha_ok=bytes_ok=0; missing=[]; mismatch=[]
    for i in pool["items"]:
        f=pathlib.Path.home()/i["path"]
        if not f.exists(): missing.append(i["name"]); continue
        raw=f.read_bytes(); checked+=1
        if len(raw)==i["bytes"]: bytes_ok+=1
        else: mismatch.append(i["name"]+":bytes")
        if hashlib.sha256(raw).hexdigest()==i["sha256"]: sha_ok+=1
        else: mismatch.append(i["name"]+":sha256")
    gate=ds.sellable_gate(role="platform",agent_switch=False,pricing=None,uploaded=bool(pool.get("uploaded")))
    return {"connected":"data-sale-skeleton <- licence-pool-17 real shards (read-only verify)",
      "pool":pool["pool"],"shards_declared":pool["shards"],"items":len(pool["items"]),
      "catalogue_items":len(cat["items"]),"total_bytes_declared":pool["total_bytes"],
      "total_bytes_items_sum":sum(i["bytes"] for i in pool["items"]),
      "total_rows_declared":pool["total_rows"],"total_rows_items_sum":sum(i["rows"] for i in pool["items"]),
      "files_checked":checked,"bytes_ok":bytes_ok,"sha256_ok":sha_ok,
      "missing":missing,"mismatch":mismatch,
      "sellable_gate":gate,"sellable":0,"uploaded":bool(pool.get("uploaded")),"pricing":None,
      "ran_at_cst":datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=8))).isoformat()}
if __name__=="__main__":
    out=run(); print(json.dumps(out,ensure_ascii=False,indent=2))
    (pathlib.Path(__file__).parent/"live-result.json").write_text(json.dumps(out,ensure_ascii=False,indent=2))
