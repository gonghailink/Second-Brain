import json, pathlib
POOL=pathlib.Path(__file__).parent/"licence-pool-17.json"
PLATFORM_SHARE=(0.60,0.70)
def load_pool(p=POOL):
    return json.loads(pathlib.Path(p).read_text())
def catalogue(role="public"):
    pool=load_pool()
    return {"shards":pool["shards"],"total_bytes":pool["total_bytes"],"total_rows":pool["total_rows"],"sellable":pool["sellable"],"items":[{"family":i["family"],"name":i["name"],"bytes":i["bytes"],"rows":i["rows"]} for i in pool["items"]]}
def sellable_gate(role="public",agent_switch=False,pricing=None,uploaded=False):
    reasons=[]
    if not uploaded: reasons.append("NOT_UPLOADED")
    if pricing is None: reasons.append("PRICING_NULL")
    if role not in ("platform","admin","agent"): reasons.append("NO_PERMISSION")
    if role=="agent" and not agent_switch: reasons.append("AGENT_SWITCH_OFF")
    return {"sellable":0 if reasons else 1,"blocked":reasons,"platform_share":PLATFORM_SHARE}
def attribution(family):
    return {"WB-IDS":"Source: World Bank IDS. CC BY 4.0."}.get(family,f"Source: {family}. Attribution required; no endorsement implied.")
